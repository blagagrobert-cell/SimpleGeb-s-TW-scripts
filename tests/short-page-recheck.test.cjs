'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const requestClock=require('./fixtures/request-clock.cjs');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const url='https://synthetic-world.invalid/game.php?screen=ranking&mode=in_a_day';

function page(type,offset,{ids=[offset+1,offset+2,offset+3],next=offset<12?offset+3:null,unknown=false,ranks=[],scores=[],dates=[]}={}){
 const rows=ids.map((id,i)=>'<tr><td>'+(unknown?'?':ranks[i]??offset+i+1)+'</td><td><a href="?screen=info_player&id='+id+'">Player '+id+'</a></td><td></td><td>'+(scores[i]??1000-id)+'</td><td>'+(dates[i]??'today')+'</td></tr>').join('');
 const link=next===null?'':'<a href="?screen=ranking&mode=in_a_day&type='+type+'&offset='+next+'">next</a>';
 return '<select><option selected value="'+type+'"></option></select><table id="in_a_day_ranking_table"><tr>'+'<th>x</th>'.repeat(5)+'</tr>'+rows+'</table><table><tr><td>'+link+'</td></tr></table>';
}

// Discovery visits 0, 3, 6 and 12. Offset 9 is only seen on the native traversal.
function fixture(t,edition,scavenge,other=()=>({ids:[1],next:null})){
 const dom=new JSDOM(''),parser=new dom.window.DOMParser();
 t.after(()=>dom.window.close());
 const clock=requestClock(),starts=[],offsets=[],controller=new AbortController();
 const visits=offset=>offsets.filter(value=>value===offset).length;
 const fetch=async (target,{signal})=>{
  const params=new URL(target).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
  starts.push(clock.clock());
  if(type==='scavenge')offsets.push(offset);
  return {ok:true,status:200,url:target,text:async()=>{
   const data=type==='scavenge'?await scavenge(offset,visits(offset),signal):other(type,offset);
   return page(type,offset,data);
  }};
 };
 const load=(options={})=>edition.loadRankings({url,fetch,...clock,signal:controller.signal,includeVillages:false,...options,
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
 await assert.rejects(s.load({allowPartial:true}),{name:'TypeError',message:'network failure'});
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

for(const [name,edition] of [['Development',development],['Library',library]]){
 test(name+' combines two short readings only when they prove every position between the adjacent pages',async t=>{
  const s=fixture(t,edition,(offset,visit)=>{
   if(offset===9)return visit===1?{ids:[10,12],ranks:[10,12]}:{ids:[11,12],ranks:[11,12]};
  });
  const result=await s.load();
  assert.deepEqual(result.map(row=>[row.id,row.scavenge]),Array.from({length:15},(_,i)=>[String(i+1),999-i]));
  assert.equal(s.visits(9),2);
  assert.equal(s.starts.length,7);
  assert.ok(s.starts.slice(1).every((time,i)=>time-s.starts[i]>=300));
 });
}

const strictFailure=error=>error.code==='INCOMPLETE_RANKING'&&!error.partial;
for(const [problem,second] of [
 ['a different ID at a shared position',{ids:[11,99],ranks:[11,12]}],
 ['a player at two positions',{ids:[10,12],ranks:[11,12]}],
 ['a changed date',{ids:[11,12],ranks:[11,12],dates:['today','yesterday']}],
 ['a changed score',{ids:[11,12],ranks:[11,12],scores:[989,980]}],
 ['a repeated rank',{ids:[11,12],ranks:[11,11]}],
 ['a score tie',{ids:[11,12],ranks:[11,12],scores:[990,988]}],
 ['an inverted score',{ids:[11,12],ranks:[11,12],scores:[995,988]}],
 ['unknown positions',{ids:[11,12],unknown:true}],
 ['no common record',{ids:[11],ranks:[11]}]
]){
 test('two short readings with '+problem+' cannot produce a ranking or partial result',async t=>{
  const s=fixture(t,library,(offset,visit)=>{
   if(offset===9)return visit===1?{ids:[10,12],ranks:[10,12]}:second;
  });
  await assert.rejects(s.load({allowPartial:true}),strictFailure);
  assert.equal(s.visits(9),2);
 });
}

test('reconstruction needs the next source rank immediately after the page',async t=>{
 const s=fixture(t,development,(offset,visit)=>{
  if(offset===9)return visit===1?{ids:[10,12],ranks:[10,12]}:{ids:[11,12],ranks:[11,12]};
  if(offset===12)return {ranks:[12,14,15]};
 });
 await assert.rejects(s.load({allowPartial:true}),strictFailure);
});

// The short page is at offset 75, followed by two more occupied pages.
function gappedPage(offset,missing){
 const ids=Array.from({length:25},(_,i)=>offset+i+1).filter(id=>id<=127&&id!==missing);
 return {ids,ranks:ids,next:offset<125?offset+25:null};
}
for(const missing of [76,87,100]){
 test('a repeated 24/25 reading at rank '+missing+' finishes traversal only as a partial result',async t=>{
  const previews=[];
  const s=fixture(t,library,offset=>gappedPage(offset,missing),()=>({ids:[missing],next:null}));
  await assert.rejects(s.load({allowPartial:true,onPreview:p=>previews.push(p)}),error=>{
   assert.equal(error.code,'INCOMPLETE_RANKING');
   assert.match(error.message,/category=scavenge; offset=75; rows=24\/25; next offset=100/);
   assert.doesNotMatch(error.message,/Player|https:/i);
   const p=error.partial;
   assert.equal(p.complete,false);
   assert.equal(p.includeVillages,false);
   assert.deepEqual(p.gaps,[{type:'scavenge',offset:75,rank:missing,missing:1}]);
   assert.deepEqual(p.completedSources,{scavenge:false,loot_res:true,loot_vil:false});
   assert.equal(p.loadedPages,7);
   assert.equal(p.rows.length,127);
   const pending=p.rows.find(row=>row.id===String(missing));
   assert.equal(pending.scavenge,null);
   assert.equal(pending.loot,1000-missing);
   assert.equal(pending.total,pending.loot);
   assert.equal(pending.pending.total,true);
   const tail=p.rows.find(row=>row.id==='127');
   assert.equal(tail.scavenge,873);
   assert.equal(tail.loot,0);
   assert.equal(tail.pending.total,false);
   return true;
  });
  assert.equal(s.visits(75),2);
  assert.ok(previews.length>0&&previews.every(p=>!p.complete&&!p.completedSources.scavenge));
  assert.ok(previews.every(p=>p.rows.find(row=>row.id===String(missing))?.scavenge===null));
 });
}

test('a persistent gap is still a hard failure by default',async t=>{
 const s=fixture(t,development,offset=>offset===9?{ids:[10,11]}:undefined);
 await assert.rejects(s.load(),strictFailure);
});

test('each incomplete category marks only its own missing scores as unknown, even without a preview callback',async t=>{
 const s=fixture(t,development,()=>undefined,(type,offset)=>{
  if(offset!==9)return;
  return type==='loot_res'?{ids:[10,12],ranks:[10,12]}:{ids:[10,11]};
 });
 await assert.rejects(s.load({allowPartial:true,includeVillages:true}),error=>{
  assert.equal(error.code,'INCOMPLETE_RANKING');
  const p=error.partial;
  assert.deepEqual(p.completedSources,{scavenge:true,loot_res:false,loot_vil:false});
  assert.equal(p.gaps.length,2);
  const a=p.rows.find(row=>row.id==='11'),b=p.rows.find(row=>row.id==='12');
  assert.equal(a.loot,null);
  assert.equal(a.villages,989);
  assert.deepEqual(a.pending,{scavenge:false,loot:true,villages:false,total:true});
  assert.equal(b.loot,988);
  assert.equal(b.villages,null);
  assert.deepEqual(b.pending,{scavenge:false,loot:false,villages:true,total:false});
  return true;
 });
});

test('a later duplicate discards the partial result',async t=>{
 const s=fixture(t,development,offset=>{
  if(offset===9)return {ids:[10,11]};
  if(offset===12)return {ids:[13,14,1]};
 });
 await assert.rejects(s.load({allowPartial:true}),error=>strictFailure(error)&&/repeated player/i.test(error.message));
});

test('cancellation after a confirmed gap never exposes a partial payload',async t=>{
 const s=fixture(t,library,offset=>offset===9?{ids:[10,11]}:undefined);
 await assert.rejects(s.load({allowPartial:true,onProgress:p=>{
  if(p.phase==='load'&&p.type==='scavenge'&&p.pages===4)s.controller.abort();
 }}),error=>!error.partial&&error.code!=='INCOMPLETE_RANKING'&&/cancel/i.test(error.message));
 assert.equal(s.visits(9),2);
});
