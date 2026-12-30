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

for(const [name,edition] of [['Development',development],['Library',library]]){
 for(const change of ['entry','promotion']){
  test(name+' reads neighbouring pages in order when a player changes rank by '+change,async t=>{
   // As offset 75 is requested, the standings change with an entry at
   // #90, or #101 promoted to #90. Fetching 100 before 75 loses #100 or
   // counts #101 twice. #100 also plundered, so a lost record looks like zero.
   const before=Array.from({length:125},(_,i)=>i+1),after=before.slice();
   const moved=change==='entry'?126:after.splice(100,1)[0];
   after.splice(89,0,moved);
   let changed=false;
   const s=fixture(t,edition,offset=>{
    changed ||= offset===75;
    const roster=changed?after:before;
    const ids=roster.slice(offset,offset+25);
    return {ids,next:offset+25<roster.length?offset+25:null,
        scores:ids.map(id=>id===moved&&changed?1821:2000-2*id)};
   },()=>({ids:[100],scores:[900],next:null}));
   const result=await s.load({allowPartial:true});
   const kept=result.find(row=>row.id==='100');
   assert.equal(kept.scavenge,1800);
   assert.equal(kept.total,2700);
   assert.deepEqual(s.offsets,change==='entry'?[0,25,50,75,100,125]:[0,25,50,75,100]);
   assert.equal(result.length,change==='entry'?126:125);
  });
 }
 test(name+' recovers a transient 24/25 first page before preview and Today',async t=>{
  const observed=[],previews=[];
  const s=fixture(t,edition,(offset,visit)=>{
   const ids=Array.from({length:25},(_,i)=>offset+i+1);
   if(!offset&&visit===1)ids.splice(10,1);
   return {ids,ranks:ids,next:offset===0?25:null};
  });
  const result=await s.load({allowPartial:true,onPreview:p=>previews.push(p),onFirstPage:({type,document})=>{
   if(type==='scavenge')observed.push(document.querySelectorAll('#in_a_day_ranking_table tr').length-1);
  }});
  assert.equal(result.length,50);
  assert.equal(result.find(row=>row.id==='11').scavenge,989);
  assert.deepEqual(s.offsets,[0,0,25]);
  assert.deepEqual(observed,[25]);
  assert.equal(previews[0].rows.length,25);
  assert.ok(s.starts.slice(1).every((time,i)=>time-s.starts[i]>=300));
 });
}
test('a premature end below the previous record count checks the adjacent page before saving',async t=>{
 const s=fixture(t,library,offset=>offset===9?{next:null}:undefined);
 await assert.rejects(s.load({previousCounts:{scavenge:15}}),/Incomplete ranking/i);
 assert.deepEqual(s.offsets,[0,3,6,9,12]);
});
for(const [reason,replacement] of [
 ['a changed player',{ids:[1,3,99],next:3}],
 ['a changed link',{ids:[1,2,3],next:null}],
 ['a second gap',{ids:[1,2],next:3}]
]){
 test('a short first page cannot be promoted after '+reason,async t=>{
  const s=fixture(t,development,(offset,visit)=>{
   if(!offset)return visit===1?{ids:[1,2]}:replacement;
   if(offset===3)return {ids:[4,5]};
  });
  const first=[];
  await assert.rejects(s.load({allowPartial:true,onFirstPage:({type})=>first.push(type)}),error=>{
   assert.equal(error.code,'INCOMPLETE_RANKING');
   assert.deepEqual(error.partial.rows.map(row=>[row.id,row.scavenge,row.loot]),[['1',null,999]]);
   assert.equal(error.partial.gaps[0].offset,0);
   return true;
  });
  assert.deepEqual(first,['loot_res']);
  assert.deepEqual(s.offsets,[0,0]);
 });
}
for(const [name,edition,short] of [['Development',development,3],['Library',library,9]]){
 test(name+' rechecks one short native page through the same request queue',async t=>{
  const s=fixture(t,edition,(offset,visit)=>{
   if(visit===1&&offset===short)return {ids:[offset+1,offset+2]};
  });
  const result=await s.load();
  assert.deepEqual(s.offsets,short===3?[0,3,6,3,9,12]:[0,3,6,9,12,9]);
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

test('two short pages in one category can share the collection allowance',async t=>{
 const s=fixture(t,development,(offset,visit)=>{
  if(visit===1&&[3,9].includes(offset))return {ids:[offset+1,offset+2]};
 });
 assert.equal((await s.load()).length,15);
 assert.equal(s.visits(3),2);
 assert.equal(s.visits(9),2);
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
 assert.equal(s.visits(12),1,'an empty successor needs no second request');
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

// Read a linked blank page before its successor, even without a saved count.
// The first two Next links can also be mechanical links past the end.
const middleRoster=Array.from({length:76},(_,i)=>i+1);
const middleOptions={allowPartial:true,previousRows:middleRoster.map(id=>({id:String(id),scavenge:900-id}))};
function emptyMiddle(t,edition,replacement={},{spent=false,roster=middleRoster}={}){
 return fixture(t,edition,(offset,visit)=>{
  const ids=roster.slice(offset,offset+25);
  if(spent&&offset===0&&visit===1)ids.pop();
  if(offset===25)return visit===1?{ids:[],next:50}:{ids,next:50,...replacement};
  return {ids,next:offset===0||offset+25<roster.length?offset+25:null};
 });
}
for(const [name,edition] of [['Development',development],['Library',library]]){
 for(const [scenario,count,previousRows] of [
  ['on first load',51],
  ['after growth from 50 to 51',51,middleOptions.previousRows.slice(0,50)],
  ['at a genuine empty end with mechanical Next',25],
  ['at a short end with mechanical Next',42]
 ]){
  test(name+' verifies a linked blank page '+scenario,async t=>{
   const roster=middleRoster.slice(0,count);
   const s=emptyMiddle(t,edition,{},{roster});
   const rows=await s.load({allowPartial:true,previousRows,
    onPreview:previousRows?undefined:preview=>assert.equal(preview.complete,false)});
   assert.deepEqual(s.offsets,[0,25,25,50]);
   assert.deepEqual(rows.map(row=>[row.id,row.rank,row.scavenge]),roster.map(id=>[String(id),id,1000-id]));
   assert.ok(s.starts.slice(1).every((time,i)=>time-s.starts[i]>=300));
  });
 }

 for(const [problem,replacement,checkBoundary] of [
  ['later records after a second blank',{ids:[]},true],
  ['later records after a short replacement',{ids:middleRoster.slice(25,49)},true],
  ['a lost Next link',{next:null}],
  ['a duplicate player',{ids:middleRoster.slice(24,49)}],
  ['a rank gap',{ranks:[27]}]
 ]){
  test(name+' rejects a linked blank page on first load with '+problem,async t=>{
   const s=emptyMiddle(t,edition,replacement);
   await assert.rejects(s.load({allowPartial:true}),strictFailure);
   assert.deepEqual(s.offsets,checkBoundary?[0,25,25,50]:[0,25,25]);
  });
 }

 for(const tied of [false,true]){
  test(name+' rechecks a linked empty middle page before its successor'+(tied?' with a competition tie':''),async t=>{
   // Player 26 can share #25 with the final player on the preceding page.
   const s=emptyMiddle(t,edition,tied?{ranks:[25],scores:[975]}:{});
   const rows=await s.load(middleOptions);
   assert.deepEqual(s.offsets,[0,25,25,50,75]);
   assert.equal(s.starts.length,6,'five scavenge reads and one loot read');
   assert.ok(s.starts.slice(1).every((time,i)=>time-s.starts[i]>=300));
   assert.deepEqual(rows.map(row=>[row.id,row.rank,row.scavenge]),middleRoster.map(id=>{
    const rank=tied&&id===26?25:id;
    return [String(id),rank,1000-rank];
   }));
  });
 }
}

for(const [problem,replacement] of [
 ['a second empty page',{ids:[]}],
 ['a changed forward link',{next:75}],
 ['a lost forward link',{next:null}],
 ['a duplicate from the preceding page',{ids:middleRoster.slice(24,49)}],
 ['a rank gap',{ranks:[27]}],
 ['an unknown position',{ranks:['?']}],
 ['a false tie',{ranks:[25]}],
 ['a score above the preceding page',{scores:[976]}],
 ['an inverted score inside the replacement',{scores:[970,973]}],
 ['an oversized replacement',{ids:middleRoster.slice(25,51)}],
 ['an incomplete replacement',{ids:middleRoster.slice(25,49)}]
]){
 test('a linked empty middle page cannot be repaired with '+problem,async t=>{
  const s=emptyMiddle(t,library,replacement);
  await assert.rejects(s.load(middleOptions),strictFailure);
  assert.deepEqual(s.offsets,[0,25,25]);
 });
}

test('a linked empty middle page accepts a dense tie continuing into the next page',async t=>{
 const s=fixture(t,library,(offset,visit)=>{
  if(offset===0)return {ids:[1,2,3],next:3};
  if(offset===3)return visit===1?{ids:[],next:6}:{ids:[4,5,6],ranks:[4,4,5],scores:[996,996,995],next:6};
  return {ids:[7],ranks:[6],scores:[994],next:null};
 });
 const rows=await s.load({previousCounts:{scavenge:7},allowPartial:true});
 assert.deepEqual(s.offsets,[0,3,3,6]);
 assert.deepEqual(rows.map(row=>row.scavenge),[999,998,997,996,996,995,994]);
});

test('a linked empty middle page can use another category’s spare recheck',async t=>{
 const s=emptyMiddle(t,development,{},{spent:true});
 assert.equal((await s.load(middleOptions)).length,76);
 assert.deepEqual(s.offsets,[0,0,25,25,50,75]);
});

for(const [name,edition] of [['Development',development],['Library',library]]){
 for(const [problem,missing,mechanical] of [
  ['a blank last page',25,false],['a 24/25 last page',1,false],
  ['a 24/25 last page followed by an empty page',1,true],['a blank last page with a mechanical Next link',25,true]
 ]){
  test(name+' rechecks '+problem+' before counting an absent record as zero',async t=>{
   const s=fixture(t,edition,(offset,visit)=>{
    const count=offset>=75?0:offset===50&&visit===1?25-missing:25;
    const ids=Array.from({length:count},(_,i)=>offset+i+1);
    return {ids,next:offset<50||mechanical&&offset===50?offset+25:null};
   },()=>({ids:[75],next:null}));
   const rows=await s.load({allowPartial:true,previousCounts:{scavenge:75}});
   const last=rows.find(row=>row.id==='75');
   assert.equal(last.scavenge,925);
   assert.equal(last.total,1850);
   const expected=missing===25?[0,25,50,50,75]:[0,25,50,75,50];
   assert.deepEqual(s.offsets,mechanical?expected:[0,25,50,50]);
   assert.ok(s.starts.slice(1).every((time,i)=>time-s.starts[i]>=300));
  });
 }
}

for(const [name,edition] of [['Development',development],['Library',library]]){
 for(const [scenario,mechanical] of [['after growth from 74 to 75',false],['on first load with an empty successor',true]]){
  test(name+' rechecks a terminal rank gap '+scenario,async t=>{
   // Missing #63 leaves 74 visible rows, so a count comparison cannot detect the gap.
   const roster=Array.from({length:75},(_,i)=>i+1);
   const s=fixture(t,edition,(offset,visit)=>{
    const ids=roster.slice(offset,offset+25);
    if(offset===50&&visit===1)ids.splice(12,1);
    return {ids,ranks:ids,next:offset<50||mechanical&&offset===50?offset+25:null};
   },()=>({ids:[63],next:null}));
   const options=mechanical?{onPreview:preview=>assert.equal(preview.complete,false)}:
    {previousRows:roster.slice(0,74).map(id=>({id:String(id),scavenge:1000-id}))};
   const rows=await s.load({allowPartial:true,...options});
   assert.deepEqual(s.offsets,mechanical?[0,25,50,75,50]:[0,25,50,50]);
   assert.equal(rows.length,75);
   const recovered=rows.find(row=>row.id==='63');
   assert.equal(recovered.scavenge,937);
   assert.equal(recovered.total,1874);
   assert.ok(s.starts.slice(1).every((time,i)=>time-s.starts[i]>=300));
  });
 }

 test(name+' rechecks a single-page ranking with a missing position before Today or preview',async t=>{
  const first=[];
  const s=fixture(t,edition,(_offset,visit)=>visit===1?
   {ids:[1,3],ranks:[1,3],next:null}:{ids:[1,2,3],ranks:[1,2,3],next:null});
  const rows=await s.load({allowPartial:true,onFirstPage:({type,document})=>{
   if(type==='scavenge')first.push(document.querySelectorAll('#in_a_day_ranking_table tr').length-1);
  },onPreview:preview=>assert.ok(preview.rows.some(row=>row.id==='2'))});
  assert.equal(rows.length,3);
  assert.deepEqual(first,[3]);
  assert.deepEqual(s.offsets,[0,0]);
 });

 test(name+' rejects a persistent terminal rank gap after just one recheck',async t=>{
  const s=fixture(t,edition,offset=>offset===3?{ids:[4,6],ranks:[4,6],next:null}:undefined);
  await assert.rejects(s.load({allowPartial:true}),error=>{
   assert.equal(error.code,'INCOMPLETE_RANKING');
   assert.match(error.message,/ranking position gap/i);
   assert.equal(error.partial.complete,false);
   assert.deepEqual(error.partial.rows.map(row=>row.id),['1','2','3']);
   assert.equal(error.partial.gaps[0].offset,3);
   return true;
  });
  assert.deepEqual(s.offsets,[0,3,3]);
 });

 test(name+' accepts a short terminal competition tie without a recheck',async t=>{
  const s=fixture(t,edition,offset=>offset===0?{ids:[1,2,3,4],next:4}:
   {ids:[5,6,7],ranks:[5,5,7],scores:[995,995,993],next:null});
  const rows=await s.load({allowPartial:true});
  assert.equal(rows.length,7);
  assert.deepEqual(s.offsets,[0,4]);
 });
}

for(const [name,edition] of [['Development',development],['Library',library]]){
 // #74 joins above #75. A missing last row now leaves 74 consecutive
 // positions, exactly as many as the previous complete ranking.
 const roster=Array.from({length:75},(_,i)=>i+1);
 const previousRows=roster.filter(id=>id!==74).map(id=>({id:String(id),scavenge:1000-id}));
 const shortEnd=offset=>({ids:roster.slice(offset,Math.min(offset+25,74)),next:offset<50?offset+25:null});

 for(const mechanical of [false,true]){
  test(name+' recovers a missing last row hidden by a newcomer, mechanical Next '+mechanical,async t=>{
   const s=fixture(t,edition,(offset,visit)=>{
    const data=shortEnd(offset);
    if(offset===50){
     if(visit===2)data.ids.push(75);
     if(mechanical)data.next=75;
    }
    return data;
   },()=>({ids:[75],next:null}));
   const rows=await s.load({allowPartial:true,previousRows});
   assert.deepEqual(s.offsets,mechanical?[0,25,50,75,50]:[0,25,50,50]);
   assert.equal(rows.length,75);
   const last=rows.find(row=>row.id==='75');
   assert.equal(last.scavenge,925);
   assert.equal(last.total,1850);
   assert.ok(s.starts.slice(1).every((time,i)=>time-s.starts[i]>=300));
  });
 }

 test(name+' recovers a missing last player after a new arrival at every final page size',async t=>{
  let current=roster.slice(0,25);
  const s=fixture(t,edition,(offset,visit)=>{
   const ids=current.slice(offset,offset+25);
   if(offset===25&&visit===1)ids.pop();
   return {ids,next:offset===0?25:null};
  });
  // An ordinary empty boundary with all previous players needs no recheck.
  const unchanged=await s.load({allowPartial:true,previousRows:previousRows.slice(0,25)});
  assert.equal(unchanged.length,25);
  assert.deepEqual(s.offsets,[0,25]);

  // At size 1 the newcomer takes #25 and the first read of offset 25 is empty.
  for(let size=25;size>=1;size--){
   const n=25+size,label='final page size '+size;
   current=roster.slice(0,n);
   s.offsets.length=0;
   s.starts.length=0;
   const prior=current.filter(id=>id!==n-1).map(id=>({id:String(id),scavenge:id===n?900:1000-id}));
   const rows=await s.load({allowPartial:true,previousRows:prior});
   assert.deepEqual(s.offsets,[0,25,25],label);
   assert.equal(s.starts.length,4,label);
   assert.deepEqual(rows.map(row=>[row.id,row.rank,row.scavenge]),current.map(id=>[String(id),id,1000-id]),label);
  }
 });

 test(name+' uses the preceding score for a linked empty page only when the missing player could fit',async t=>{
  const s=fixture(t,edition,(offset,visit)=>{
   if(!offset)return {ids:[1,2,3],next:3};
   return {ids:visit===1?[]:[4],ranks:[3],scores:[997],next:null};
  });
  const prior=score=>[{id:'1',scavenge:999},{id:'2',scavenge:998},{id:'4',scavenge:score}];
  const high=await s.load({previousRows:prior(998)});
  assert.equal(high.length,3);
  assert.deepEqual(s.offsets,[0,3]);
  s.offsets.length=0;
  const tied=await s.load({previousRows:prior(997)});
  assert.deepEqual(s.offsets,[0,3,3]);
  assert.equal(tied.find(row=>row.id==='4').scavenge,997);
 });

 test(name+' rechecks a missing last row in a single-page ranking before Today',async t=>{
  const first=[];
  const s=fixture(t,edition,(_offset,visit)=>({ids:visit===1?[1,2]:[1,2,3],ranks:[1,2,2],scores:[999,998,998],next:null}));
  const rows=await s.load({previousRows:[{id:'1',scavenge:999},{id:'3',scavenge:998}],
   onFirstPage:({type,document})=>{if(type==='scavenge')first.push(document.querySelectorAll('#in_a_day_ranking_table tr').length-1);}});
  assert.deepEqual(s.offsets,[0,0]);
  assert.deepEqual(first,[3]);
  assert.equal(rows.find(row=>row.id==='3').scavenge,998);
 });

 test(name+' verifies a possible departure at the end after an earlier repair',async t=>{
  const s=fixture(t,edition,(offset,visit)=>{
   const data=shortEnd(offset);
   if(offset===25&&visit===1)data.ids.pop();
   return data;
  });
  const rows=await s.load({allowPartial:true,previousRows});
  assert.deepEqual(s.offsets,[0,25,50,25,50]);
  assert.equal(rows.length,74);
  assert.ok(!rows.some(row=>row.id==='75'));
 });

 test(name+' confirms a missing last row when the player left every category',async t=>{
  const s=fixture(t,edition,shortEnd);
  const rows=await s.load({allowPartial:true,previousRows});
  assert.deepEqual(s.offsets,[0,25,50,50]);
  assert.equal(rows.length,74);
  assert.ok(rows.some(row=>row.id==='74'));
  assert.ok(!rows.some(row=>row.id==='75'));
 });

 test(name+' never probes for a missing last row when the prior score exceeds the tail',async t=>{
  const prior=previousRows.map(row=>row.id==='75'?{...row,scavenge:980}:row);
  const s=fixture(t,edition,shortEnd,()=>({ids:[75],next:null}));
  await assert.rejects(s.load({allowPartial:true,previousRows:prior}),error=>{
   assert.equal(error.code,'INCOMPLETE_RANKING');
   const p=error.partial,player=p.rows.find(row=>row.id==='75');
   assert.equal(p.rows.length,75);
   assert.deepEqual(p.gaps.map(gap=>[gap.reason,gap.offset]),[['coverage',null]]);
   assert.deepEqual([player.scavenge,player.total,player.pending.total],[null,925,true]);
   return true;
  });
  assert.deepEqual(s.offsets,[0,25,50]);
 });
}

for(const mechanical of [false,true]){
 test('a stable shorter last page is accepted with one boundary check, mechanical Next '+mechanical,async t=>{
  const s=fixture(t,development,offset=>{
   if(offset===6)return {ids:[7,8],next:mechanical?9:null};
   if(offset>=9)return {ids:[],next:null};
  });
  const result=await s.load({previousCounts:{scavenge:9}});
  assert.equal(result.length,8);
  assert.deepEqual(s.offsets,mechanical?[0,3,6,9,6]:[0,3,6,6,9]);
 });
}

for(const [change,fresh] of [
 ['a different player',{ids:[7,99,9]}],
 ['changed ranks',{ids:[8,7,9]}],
 ['a changed Next link',{ids:[7,8,9],next:9}],
 ['an oversized replacement',{ids:[7,8,9,10]}]
]){
 test('a last page recheck cannot accept '+change,async t=>{
  const s=fixture(t,library,(offset,visit)=>{
   if(offset===6)return visit===1?{ids:[7,8],next:null}:{next:null,...fresh};
   if(offset>=9)return {ids:[],next:null};
  });
  await assert.rejects(s.load({allowPartial:true,previousCounts:{scavenge:9}}),strictFailure);
  assert.deepEqual(s.offsets,[0,3,6,6]);
 });
}

test('the last page can confirm a departure after an earlier repair',async t=>{
 const s=fixture(t,development,(offset,visit)=>{
  if(offset===3&&visit===1)return {ids:[4,5]};
  if(offset===6)return {ids:[7,8],next:null};
  if(offset>=9)return {ids:[],next:null};
 });
 assert.equal((await s.load({allowPartial:true,previousCounts:{scavenge:9}})).length,8);
 assert.deepEqual(s.offsets,[0,3,6,3,6,9]);
});

for(const [name,edition] of [['Development',development],['Library',library]]){
 for(const [problem,terminal,offsets] of [
  ['a lost first Next link',offset=>offset===0?{next:null}:undefined,[0,3]],
  ['an early short ending',offset=>offset===3?{ids:[4,5],next:null}:undefined,[0,3,6]],
  ['an empty first page with no link',()=>({ids:[],next:null}),[0,0]],
  ['an empty first page with Next',()=>({ids:[],next:3}),[0,0]]
 ]){
  test(name+' protects a saved ranking after '+problem,async t=>{
   const s=fixture(t,edition,terminal);
   await assert.rejects(s.load({allowPartial:true,previousCounts:{scavenge:15}}),strictFailure);
   assert.deepEqual(s.offsets,offsets);
  });
 }
 test(name+' rejects a stale successor when a player enters during a 24/25 recheck',async t=>{
  // The missing #50 still has a plunder record. A new #40 pushes them
  // onto the already-read next page, silently turning their scavenging into 0.
  const roster=Array.from({length:75},(_,i)=>i+1);
  const s=fixture(t,edition,(offset,visit)=>{
   if(offset===25&&visit===2)roster.splice(39,0,76);
   const ids=roster.slice(offset,offset+25);
   if(offset===25&&visit===1)ids.pop();
   return {ids,next:offset+25<roster.length?offset+25:null,scores:ids.map(id=>id===76?1921:2000-2*id)};
  },()=>({ids:[50],next:null}));
  await assert.rejects(s.load({allowPartial:true,previousCounts:{scavenge:75}}),error=>{
   assert.equal(error.code,'INCOMPLETE_RANKING');
   const p=error.partial,player=p.rows.find(row=>row.id==='50');
   assert.equal(p.gaps[0].offset,25);
   assert.equal(p.rows.length,26);
   assert.ok(p.rows.every(r=>Number(r.id)<=25||r.id==='50'));
   assert.deepEqual([player.scavenge,player.loot,player.pending.total],[null,950,true]);
   return true;
  });
  assert.deepEqual(s.offsets,[0,25,50,25]);
 });
}

for(const [name,edition] of [['Development',development],['Library',library]]){
 test(name+' rechecks a first-load empty page before Today and preview',async t=>{
  const roster=Array.from({length:26},(_,i)=>i+1),observed=[],previews=[];
  const s=fixture(t,edition,(offset,visit)=>{
   if(offset)return {ids:[26],next:null};
   if(visit===1)return {ids:[],next:25};
   return {ids:roster.slice(0,25),next:25,ranks:[1,1,3],scores:[999,999,997]};
  });
  const rows=await s.load({allowPartial:true,onPreview:p=>previews.push(p),onFirstPage:({type,document})=>{
   if(type==='scavenge')observed.push(document.querySelectorAll('#in_a_day_ranking_table tr').length-1);
  }});
  assert.deepEqual(s.offsets,[0,0,25]);
  assert.deepEqual(observed,[25]);
  assert.equal(previews[0].rows.length,25);
  assert.equal(previews[0].rows.find(row=>row.id==='2').scavenge,999);
  assert.deepEqual(rows.map(row=>[row.id,row.scavenge]),roster.map(id=>[String(id),id===2?999:1000-id]));
  assert.ok(s.starts.slice(1).every((time,i)=>time-s.starts[i]>=300));
 });

 test(name+' rejects a first-load empty page with a forward link to later records',async t=>{
  const s=fixture(t,edition,offset=>offset===0?{ids:[]}:undefined);
  await assert.rejects(s.load({allowPartial:true}),strictFailure);
  assert.deepEqual(s.offsets,[0,0,3]);
 });

 for(const linked of [true,false]){
  test(name+' accepts a genuine first-load empty page '+(linked?'with mechanical Next':'without Next'),async t=>{
   const s=fixture(t,edition,offset=>({ids:[],next:linked&&offset===0?3:null}));
   const rows=await s.load({allowPartial:true});
   assert.deepEqual(s.offsets,linked?[0,0,3]:[0]);
   assert.deepEqual(rows.map(row=>[row.id,row.scavenge]),[['1',0]]);
  });
 }
}

for(const [problem,replacement] of [
 ['a lost Next link',{next:null}],
 ['a changed Next link',{next:6}],
 ['a second blank page pointing to a different offset',{ids:[],next:6}],
 ['positions starting at rank two',{ranks:[2,3,4]}],
 ['a short replacement',{ids:[1,2]}],
 ['a duplicate player',{ids:[1,2,2]}],
 ['an unknown position',{unknown:true}],
 ['a rank gap',{ranks:[1,3,3]}],
 ['a false tie',{ranks:[1,1,3]}],
 ['inverted scores',{scores:[995,998,997]}]
]){
 test('a first-load empty page cannot be repaired with '+problem,async t=>{
  const observed=[];
  const s=fixture(t,library,(_offset,visit)=>visit===1?{ids:[]}:replacement);
  await assert.rejects(s.load({allowPartial:true,onPreview:()=>observed.push('preview'),onFirstPage:({type})=>{
   if(type==='scavenge')observed.push('Today');
  }}),strictFailure);
  assert.deepEqual(s.offsets,[0,0]);
  assert.deepEqual(observed,[]);
 });
}

test('a first-load empty page and a second gap share the allowance',async t=>{
 const s=fixture(t,development,(offset,visit)=>{
  if(offset===0&&visit===1)return {ids:[]};
  if(offset===3)return {ids:[4,5]};
 });
 await assert.rejects(s.load({allowPartial:true}),error=>error.partial?.gaps[0].rank===6);
 assert.deepEqual(s.offsets,[0,0,3,6,3,9,12]);
});

test('a second gap can use a spare recheck after the first page recovers before Today',async t=>{
 const first=[];
 const s=fixture(t,development,(offset,visit)=>{
  if(offset===0&&visit===1)return {ids:[],next:null};
  if(offset===3)return {ids:[4,5]};
 });
 await assert.rejects(s.load({allowPartial:true,previousCounts:{scavenge:15},onFirstPage:({type,document})=>{
  if(type==='scavenge')first.push(document.querySelectorAll('#in_a_day_ranking_table tr').length-1);
 }}),error=>error.partial?.gaps[0].rank===6);
 assert.deepEqual(first,[3]);
 assert.deepEqual(s.offsets,[0,0,3,6,3,9,12]);
});

test('a shorter single page cannot use a repeated first page to prove its unknown boundary',async t=>{
 const s=fixture(t,library,()=>({ids:[1,2],ranks:[1,2],next:null}));
 await assert.rejects(s.load({previousCounts:{scavenge:15}}),strictFailure);
 assert.deepEqual(s.offsets,[0,2]);
});

test('a shorter single page and an empty native successor still form a complete listing',async t=>{
 const s=fixture(t,development,offset=>({ids:offset?[]:[1,2],next:null}));
 const rows=await s.load({previousCounts:{scavenge:3}});
 assert.deepEqual(rows.map(row=>row.id),['1','2']);
 assert.deepEqual(s.offsets,[0,2]);
});

test('a full interior replacement with unknown original positions cannot prove the cached successor',async t=>{
 const s=fixture(t,library,(offset,visit)=>offset===3&&visit===1?{ids:[4,5],unknown:true}:undefined);
 await assert.rejects(s.load({allowPartial:true}),error=>{
  assert.equal(error.code,'INCOMPLETE_RANKING');
  assert.equal(error.partial.gaps[0].offset,3);
  assert.deepEqual(error.partial.rows.map(row=>row.id),['1','2','3']);
  return true;
 });
 assert.deepEqual(s.offsets,[0,3,6,3]);
});

function isolatedShortPage(error){
 assert.equal(error.code,'INCOMPLETE_RANKING');
 const p=error.partial;
 assert.equal(p.complete,false);
 assert.equal(p.completedSources.scavenge,false);
 assert.equal(p.completedSources.loot_res,true);
 assert.equal(p.totalPages,null);
 assert.deepEqual(p.gaps.map(gap=>[gap.type,gap.offset,gap.reason]),[['scavenge',9,'incomplete']]);
 assert.deepEqual(p.rows.map(row=>Number(row.id)),[1,2,3,4,5,6,7,8,9]);
 return true;
}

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
 test('two short readings with '+problem+' expose only earlier verified rows',async t=>{
  const s=fixture(t,library,(offset,visit)=>{
   if(offset===9)return visit===1?{ids:[10,12],ranks:[10,12]}:second;
  });
  await assert.rejects(s.load({allowPartial:true}),isolatedShortPage);
  assert.equal(s.visits(9),2);
 });
}

for(const [name,edition] of [['Development',development],['Library',library]]){
 test(name+' isolates a 24/25 page restored after two players exchanged ranks',async t=>{
  const villages=[];
  const data=offset=>({ids:Array.from({length:25},(_,i)=>offset+i+1),next:offset<100?offset+25:null});
  const s=fixture(t,edition,data,(type,offset)=>{
   const page=data(offset);
   if(type!=='loot_vil')return page;
   const repeat=villages.includes(offset);
   villages.push(offset);
   if(offset===50){
    if(!repeat)page.ids.pop();
    else{
     // Player 56 improves and overtakes player 55 during the recheck.
     [page.ids[4],page.ids[5]]=[56,55];
    }
   }
   page.scores=page.ids.map(id=>repeat&&id===56?1891:2000-2*id);
   return page;
  });
  await assert.rejects(s.load({includeVillages:true,allowPartial:true}),error=>{
   assert.equal(error.code,'INCOMPLETE_RANKING');
   const p=error.partial;
   assert.deepEqual(p.completedSources,{scavenge:true,loot_res:true,loot_vil:false});
   assert.deepEqual(p.gaps.map(gap=>[gap.type,gap.offset]),[['loot_vil',50]]);
   assert.equal(p.rows.length,125);
   assert.ok(p.rows.every(r=>!r.pending.total&&r.total===2*(1000-Number(r.id))));
   assert.ok(p.rows.every(r=>Number(r.id)<=50?r.villages===2000-2*Number(r.id):r.villages===null));
   return true;
  });
  assert.deepEqual(villages,[0,25,50,75,50]);
  assert.equal(s.starts.length,15);
 });
 for(const problem of ['tie before the short page','score changes during recheck']){
  test(name+' isolates an uncertain village ranking after a scavenging gap and a '+problem,async t=>{
   const villages=[];
   const s=fixture(t,edition,offset=>offset===3?{ids:[4,5]}:undefined,(type,offset)=>{
    if(type!=='loot_vil')return;
    villages.push(offset);
    if(offset===3&&problem.startsWith('tie'))return {ranks:[4,5,5],scores:[996,995,995]};
    if(offset===6)return {ids:[7,8],scores:[993,problem.startsWith('score')&&villages.filter(o=>o===6).length>1?991:992]};
   });
   await assert.rejects(s.load({includeVillages:true,allowPartial:true,concurrency:1}),error=>{
    assert.equal(error.code,'INCOMPLETE_RANKING');
    const p=error.partial;
    assert.deepEqual(p.completedSources,{scavenge:false,loot_res:true,loot_vil:false});
    assert.deepEqual(p.gaps.map(gap=>[gap.type,gap.offset]),[['scavenge',3],['loot_vil',6]]);
    assert.equal(p.totalPages,null);
    assert.equal(p.rows.length,15);
    const tail=p.rows.find(row=>row.id==='15');
    assert.equal(tail.villages,null);
    assert.equal(tail.total,1970);
    assert.equal(tail.pending.total,false);
    assert.equal(p.rows.filter(row=>row.villages!==null).length,6);
    return true;
   });
   assert.deepEqual(villages,[0,3,6,9,6]);
   assert.equal(s.starts.length,16);
  });
 }
}

test('reconstruction needs the next source rank immediately after the page',async t=>{
 const s=fixture(t,development,(offset,visit)=>{
  if(offset===9)return visit===1?{ids:[10,12],ranks:[10,12]}:{ids:[11,12],ranks:[11,12]};
  if(offset===12)return {ranks:[12,14,15]};
 });
 await assert.rejects(s.load({allowPartial:true}),isolatedShortPage);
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

for(const [name,edition] of [['Development',development],['Library',library]]){
 test(name+' distinguishes missing records from reported zeros alongside a separate partial page',async t=>{
  // A repeated scavenging gap at #6 would otherwise hide the loss of
  // player 4 from plunder and player 7 from villages.
  const s=fixture(t,edition,offset=>offset===3?{ids:[4,5]}:undefined,type=>type==='loot_res'
   ?{ids:[7,6,5],scores:[600,400,0],next:null}
   :{ids:[4,5,6,8],scores:[40,30,20,10],next:null});
  const previousRows=[{id:'4',loot:250,villages:35},{id:'5',loot:110,villages:24},{id:'7',loot:300,villages:15}];
  await assert.rejects(s.load({allowPartial:true,includeVillages:true,previousRows}),error=>{
   assert.equal(error.code,'INCOMPLETE_RANKING');
   const {rows,completedSources}=error.partial;
   const player=id=>rows.find(row=>row.id===id);
   const missing=player('4'),zero=player('5'),village=player('7');
   assert.equal(missing.loot,null);
   assert.equal(missing.villages,40);
   assert.equal(missing.total,996);
   assert.deepEqual(missing.pending,{scavenge:false,loot:true,villages:false,total:true});
   assert.equal(zero.loot,0);
   assert.equal(zero.total,995);
   assert.deepEqual(zero.pending,{scavenge:false,loot:false,villages:false,total:false});
   assert.equal(village.villages,null);
   assert.equal(village.total,1593);
   assert.deepEqual(village.pending,{scavenge:false,loot:false,villages:true,total:false});
   assert.deepEqual(completedSources,{scavenge:false,loot_res:false,loot_vil:false});
   assert.equal(player('8').pending.total,false,'an unrelated player keeps the ordinary complete-source comparison');
   return true;
  });
 });
}

test('a non-adjacent duplicate discards the disputed category from partial results',async t=>{
 const s=fixture(t,development,offset=>{
  if(offset===9)return {ids:[10,11]};
  if(offset===12)return {ids:[13,14,1]};
 });
 await assert.rejects(s.load({allowPartial:true}),error=>{
  assert.match(error.message,/repeated player/i);
  assert.equal(error.partial.gaps.at(-1).reason,'movement');
  assert.deepEqual(error.partial.rows.map(row=>[row.id,row.scavenge]),[['1',null]]);
  return true;
 });
});

test('cancellation after a confirmed gap never exposes a partial payload',async t=>{
 const s=fixture(t,library,offset=>offset===9?{ids:[10,11]}:undefined);
 await assert.rejects(s.load({allowPartial:true,onProgress:p=>{
  if(p.phase==='load'&&p.type==='scavenge'&&p.pages===4)s.controller.abort();
 }}),error=>!error.partial&&error.code!=='INCOMPLETE_RANKING'&&/cancel/i.test(error.message));
 assert.equal(s.visits(9),2);
});

for(const [name,edition] of [['Development',development],['Library',library]]){
 for(const villages of [false,true]){
  const budget=villages?3:2;
  test(name+' pools '+budget+' verifications across active rankings and skips an unverified page on exhaustion',async t=>{
   for(const excess of [false,true]){
    const broken=budget+Number(excess);
    const s=fixture(t,edition,(offset,visit)=>{
     const short=visit===1&&offset>0&&offset<=broken*3;
     return {ids:Array.from({length:short?2:3},(_,i)=>offset+i+1),next:offset<15?offset+3:null};
    });
    const load=s.load({includeVillages:villages,allowPartial:true});
    if(excess){
     await assert.rejects(load,error=>{
      assert.equal(error.code,'INCOMPLETE_RANKING');
      const partial=error.partial;
      assert.deepEqual(partial.gaps,[{type:'scavenge',offset:broken*3,rank:null,missing:null,reason:'budget',skipped:true}]);
      assert.equal(partial.completedSources.scavenge,false);
      assert.equal(partial.totalPages,6+budget-1);
      const kept=Array.from({length:18},(_,i)=>i+1).filter(id=>id<=broken*3||id>broken*3+3);
      assert.deepEqual(partial.rows.map(row=>Number(row.id)),kept);
      return true;
     });
    }else{
     const rows=await load;
     assert.equal(rows.length,18);
     assert.deepEqual(rows.map(x=>x.scavenge),Array.from({length:18},(_,i)=>999-i));
    }
    assert.equal(s.offsets.length-new Set(s.offsets).size,budget);
    assert.ok(s.offsets.every(offset=>s.visits(offset)<=2));
    assert.ok(s.starts.slice(1).every((time,i)=>time-s.starts[i]>=300));
   }
  });
 }
 test(name+' two stable holes in one ranking retain verified players and both unknown scores',async t=>{
  const s=fixture(t,edition,offset=>offset===3?{ids:[4,6],ranks:[4,6]}:offset===9?{ids:[10,11]}:undefined,
     ()=>({ids:[5,12],next:null}));
  await assert.rejects(s.load({allowPartial:true}),error=>{
   const p=error.partial;
   assert.deepEqual(p.gaps.map(gap=>[gap.offset,gap.rank]),[[3,5],[9,12]]);
   assert.equal(p.rows.length,15);
   for(const id of ['5','12']){
    const row=p.rows.find(row=>row.id===id);
    assert.equal(row.scavenge,null);
    assert.equal(row.pending.total,true);
    assert.equal(row.total,row.loot);
   }
   assert.equal(p.rows.find(row=>row.id==='15').scavenge,985);
   return true;
  });
  assert.deepEqual(s.offsets,[0,3,6,3,9,12,9]);
 });
 test(name+' competing rankings cannot overdraw the shared recheck allowance',async t=>{
  const seen=[];
  const data=(type,offset)=>{
   const key=type+':'+offset,first=!seen.includes(key);
   seen.push(key);
   return {ids:Array.from({length:first&&[3,9].includes(offset)?2:3},(_,i)=>offset+1+i)};
  };
  const s=fixture(t,edition,offset=>data('scavenge',offset),data);
  await assert.rejects(s.load({includeVillages:true,allowPartial:true}),error=>{
   const p=error.partial;
   assert.equal(p.totalPages,15);
   assert.equal(p.gaps.length,3);
   assert.ok(p.gaps.every(g=>g.reason==='budget'&&g.skipped&&g.offset===9));
   assert.deepEqual(p.rows.map(row=>Number(row.id)),[1,2,3,4,5,6,7,8,9,13,14,15]);
   return true;
  });
  assert.equal(seen.length-new Set(seen).size,3);
  assert.ok(seen.every(key=>seen.filter(item=>item===key).length<=2));
 });
 test(name+' ready neighbouring pages form pairs without starving other rankings',async t=>{
  const starts=[];
  const data=(type,offset)=>{starts.push(type+':'+offset);};
  const s=fixture(t,edition,offset=>data('scavenge',offset),data);
  const rows=await s.load({includeVillages:true,...delayedClock()});
  assert.equal(rows.length,15);
  assert.deepEqual(starts.slice(0,3),['scavenge:0','loot_res:0','loot_vil:0']);
  assert.deepEqual(starts.slice(3,9),['scavenge:3','scavenge:6','loot_res:3','loot_res:6','loot_vil:3','loot_vil:6']);
  assert.equal(starts.length,15);
  function delayedClock(){
   let now=0;
   return {clock:()=>now,wait:async ms=>{await new Promise(resolve=>setImmediate(resolve));now+=ms;}};
  }
 });
}

test('a later conflicting short page preserves only verified records from earlier pages',async t=>{
 const s=fixture(t,library,(offset,visit)=>{
  if(offset===3)return {ids:[4,5]};
  if(offset===9)return visit===1?{ids:[10,11]}:{ids:[10,12],ranks:[10,12],scores:[700,699]};
 });
 await assert.rejects(s.load({allowPartial:true}),error=>{
  assert.equal(error.code,'INCOMPLETE_RANKING');
  const {gaps,rows,totalPages}=error.partial;
  assert.equal(totalPages,null);
  assert.deepEqual(gaps.map(gap=>[gap.offset,gap.missing]),[[3,1],[9,null]]);
  assert.deepEqual(rows.map(row=>Number(row.id)),[1,2,3,4,5,7,8,9]);
  return true;
 });
 assert.deepEqual(s.offsets,[0,3,6,3,9,12,9]);
});

test('an exhausted allowance cannot silently remove a player hidden by a newcomer',async t=>{
 const roster=Array.from({length:75},(_,i)=>i+1);
 const previousRows=roster.filter(id=>id!==74).map(id=>({id:String(id),scavenge:1000-id}));
 const s=fixture(t,library,(offset,visit)=>{
  const ids=roster.slice(offset,offset+25);
  if(visit===1)ids.pop();
  return {ids,next:offset<50?offset+25:null};
 });
 await assert.rejects(s.load({allowPartial:true,previousRows}),error=>error.code==='INCOMPLETE_RANKING'&&error.partial?.gaps[0].offset===50);
 assert.deepEqual(s.offsets,[0,0,25,50,25]);
});

test('a short page cannot use a blank successor whose recheck loses Next',async t=>{
 const s=fixture(t,development,(offset,visit)=>{
  if(offset===3&&visit===1)return {ids:[4,5]};
  if(offset===6)return visit===1?{ids:[]}:{next:null};
 });
 await assert.rejects(s.load({allowPartial:true}),error=>error.code==='INCOMPLETE_RANKING');
 assert.deepEqual(s.offsets,[0,3,6,6]);
});
