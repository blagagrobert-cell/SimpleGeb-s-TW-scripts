'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const requestClock=require('./fixtures/request-clock.cjs');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const url='https://synthetic-world.invalid/game.php?screen=ranking&mode=in_a_day';

// A recovered scavenging page and a stable plunder gap spend two checks.
// With Villages on, its own stable gap spends the third. The last category
// ends below the previous count and cannot be rechecked.
function scenario(t,edition,{villages=false,mechanical=false,oldPages=false,change,deny=false,size=25}={}){
 const dom=new JSDOM(''),parser=new dom.window.DOMParser();
 t.after(()=>dom.window.close());
 const clock=requestClock(),calls=[],starts=[];
 const target=villages?'loot_vil':'loot_res',end=size*3,count=end+size;
 const previousRows=Array.from({length:count+(oldPages?1:0)},(_,i)=>({id:String(i+1),loot:1,scavenge:1,villages:1}));
 const fetch=async address=>{
  const params=new URL(address).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
  const key=type+':'+offset,repeat=calls.includes(key);
  starts.push(clock.clock());calls.push(key);
  if(deny&&type===target&&offset===count)return {url:address,ok:false,status:403};
  const rows=Array.from({length:offset>=count?0:size},(_,i)=>({id:offset+i+1,rank:offset+i+1,score:999-offset-i}));
  if(offset===size&&(type!=='scavenge'||!repeat))rows.pop();
  if(type===target&&offset===end){
   rows.pop();
   change?.(rows);
  }
  const body=rows.map(({id,rank,score})=>'<tr><td>'+rank+'</td><td><a href="?screen=info_player&id='+id+'">Player '+id+'</a></td><td></td><td>'+score+'</td><td>today</td></tr>').join('');
  const linked=offset<end||mechanical&&type===target&&offset===end;
  const next=linked?'<a href="?screen=ranking&mode=in_a_day&type='+type+'&offset='+(offset+size)+'">next</a>':'';
  return {ok:true,status:200,url:address,text:async()=>'<select><option selected value="'+type+'"></option></select><table id="in_a_day_ranking_table"><tr>'+'<th>x</th>'.repeat(5)+'</tr>'+body+'</table><table><tr><td>'+next+'</td></tr></table>'};
 };
 const run=()=>edition.loadRankings({url,fetch,...clock,allowPartial:true,includeVillages:villages,
  concurrency:1,previousRows,parseHTML:body=>parser.parseFromString(body,'text/html')});
 return {run,calls,starts,target,end,count};
}

for(const [name,edition] of [['Development',development],['Library',library]]){
 for(const villages of [false,true])for(const mechanical of [false,true]){
  test(name+' retains only observed final records after the last check, Villages '+villages+', mechanical Next '+mechanical,async t=>{
   const s=scenario(t,edition,{villages,mechanical,oldPages:villages});
   const field=villages?'villages':'loot';
   await assert.rejects(s.run(),error=>{
    assert.equal(error.code,'INCOMPLETE_RANKING');
    const p=error.partial;
    assert.equal(p.complete,false);
    assert.equal(p.totalPages,null);
    assert.equal(p.completedSources[s.target],false);
    assert.equal(p.gaps.at(-1).reason,'budget');
    assert.ok(p.gaps.some(g=>g.type===s.target&&g.rank===50));
    const byId=new Map(p.rows.map(row=>[Number(row.id),row]));
    for(let id=76;id<100;id++){
     const row=byId.get(id);
     assert.equal(row[field],1000-id);
     assert.equal(row.pending[field],false);
     assert.equal(row.pending.total,false);
    }
    for(const id of [50,100]){
     const row=byId.get(id);
     assert.equal(row[field],null);
     assert.equal(row.pending[field],true);
     assert.equal(row.pending.total,id===50||!villages);
    }
    return true;
   });
   assert.deepEqual(s.calls.filter((key,i)=>s.calls.indexOf(key)!==i),
    villages?['scavenge:25','loot_res:25','loot_vil:25']:['scavenge:25','loot_res:25']);
   assert.equal(s.calls.filter(key=>key===s.target+':100').length,mechanical||villages?1:0);
   assert.ok(s.starts.slice(1).every((time,i)=>time-s.starts[i]>=300));
  });
 }

 for(const [problem,change] of [
  ['a repeated ID',rows=>rows[1].id=rows[0].id],
  ['a previously seen ID',rows=>rows[0].id=1],
  ['an unnumbered row',rows=>rows[0].rank='?'],
  ['a rank gap',rows=>rows[1].rank++],
  ['a wrong page',rows=>rows.forEach(row=>row.rank--)],
  ['a score inversion',rows=>rows[1].score=rows[0].score+1],
  ['a boundary inversion',rows=>rows[0].score=1000],
  ['a decreased personal record',rows=>rows[1].score=0]
 ]){
  test(name+' excludes the entire disputed final page with '+problem,async t=>{
   const s=scenario(t,edition,{mechanical:true,size:3,change});
   await assert.rejects(s.run(),error=>{
    const p=error.partial;
    assert.equal(error.code,'INCOMPLETE_RANKING');
    assert.ok(p.rows.filter(r=>Number(r.id)>s.end).every(r=>r.loot===null&&r.pending.total));
    assert.equal(p.rows.find(r=>r.id==='1').loot,999);
    return true;
   });
  });
 }
 test(name+' never saves a short tail after a denied boundary read',async t=>{
  const s=scenario(t,edition,{mechanical:true,size:3,deny:true});
  await assert.rejects(s.run(),error=>!error.partial&&error.code!=='INCOMPLETE_RANKING');
  assert.equal(s.calls.at(-1),s.target+':'+s.count);
 });
}
