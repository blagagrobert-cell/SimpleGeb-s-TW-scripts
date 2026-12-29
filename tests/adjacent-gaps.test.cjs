'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const requestClock=require('./fixtures/request-clock.cjs');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const url='https://synthetic-world.invalid/game.php?screen=ranking&mode=in_a_day';

function fixture(t,edition,second=75,change=()=>{}){
 const dom=new JSDOM(''),parser=new dom.window.DOMParser(),offsets=[];
 t.after(()=>dom.window.close());
 const fetch=async target=>{
  const params=new URL(target).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
  const scavenging=type==='scavenge';
  if(scavenging)offsets.push(offset);
  // Both absent players also plundered. Keep their unknown scores distinct from zero.
  const ids=scavenging?Array.from({length:25},(_,i)=>offset+i+1).filter(id=>id<=99&&id!==50&&id!==second):[50,second];
  const rows=ids.map((id,i)=>({id,rank:scavenging?id:i+1,score:1000-id}));
  if(scavenging)change(rows,offset,offsets.filter(value=>value===offset).length);
  const body=rows.map(({id,rank,score})=>'<tr><td>'+rank+'</td><td><a href="?screen=info_player&id='+id+'">Player '+id+'</a></td><td></td><td>'+score+'</td><td>today</td></tr>').join('');
  const next=scavenging&&offset<75?'<a href="?screen=ranking&mode=in_a_day&type=scavenge&offset='+(offset+25)+'">next</a>':'';
  return {ok:true,status:200,url:target,text:async()=>'<select><option selected value="'+type+'"></option></select><table id="in_a_day_ranking_table"><tr>'+'<th>x</th>'.repeat(5)+'</tr>'+body+'</table><table><tr><td>'+next+'</td></tr></table>'};
 };
 const load=()=>edition.loadRankings({url,fetch,...requestClock(),includeVillages:false,allowPartial:true,
  parseHTML:text=>parser.parseFromString(text,'text/html')});
 return {load,offsets};
}

for(const [name,edition] of [['Development',development],['Library',library]]){
 for(const second of [75,62]){
  test(name+' retains the tail after consecutive stable 24/25 pages missing #50 and #'+second,async t=>{
   const s=fixture(t,edition,second);
   await assert.rejects(s.load(),error=>{
    assert.equal(error.code,'INCOMPLETE_RANKING');
    const p=error.partial;
    assert.equal(p.complete,false);
    assert.deepEqual(p.gaps,[25,50].map((offset,i)=>({type:'scavenge',offset,missing:1,rank:i?second:50})));
    const byId=new Map(p.rows.map(row=>[Number(row.id),row]));
    assert.equal(byId.size,99);
    for(let id=1;id<=99;id++){
     const missing=id===50||id===second;
     assert.equal(byId.get(id).scavenge,missing?null:1000-id);
     assert.equal(byId.get(id).pending.total,missing);
    }
    return true;
   });
   assert.deepEqual(s.offsets,[0,25,50,25,75,50]);
  });
 }
}

for(const [scenario,change] of [
 ['an unknown position',(rows,offset)=>{if(offset===50)rows[3].rank='?';}],
 ['tied positions',(rows,offset)=>{if(offset===50)Object.assign(rows[3],{rank:53,score:947});}],
 ['a score inversion at the successor',(rows,offset)=>{if(offset===75)rows[0].score=927;}],
 ['an uncertain successor',(rows,offset)=>{if(offset===75)rows[0].rank='?';}],
 ['a changed record on recheck',(rows,offset,visit)=>{if(offset===50&&visit===2)rows[0].score=950;}],
 ['complementary readings across an unverified boundary',(rows,offset,visit)=>{
  if(offset===50&&visit===2)rows[23]={id:75,rank:75,score:925};
 }]
]){
 test('a confirmed missing #50 cannot justify '+scenario,async t=>{
  const s=fixture(t,library,75,change);
  await assert.rejects(s.load(),error=>{
   assert.equal(error.code,'INCOMPLETE_RANKING');
   const p=error.partial;
   assert.deepEqual(p.gaps.map(gap=>[gap.offset,gap.rank,gap.missing]),[[25,50,1],[50,null,null]]);
   assert.equal(p.rows.filter(row=>row.scavenge!=null).length,49);
   return true;
  });
 });
}

test('a tie at #49 alone does not establish a missing #50',async t=>{
 const s=fixture(t,development,75,(rows,offset)=>{
  if(offset===25)rows.push({id:50,rank:49,score:951});
 });
 await assert.rejects(s.load(),error=>{
  assert.equal(error.code,'INCOMPLETE_RANKING');
  assert.match(error.message,/Neighbouring positions/);
  assert.equal(error.partial.complete,false);
  assert.equal(error.partial.gaps[0].offset,50);
  assert.equal(error.partial.rows.filter(row=>row.scavenge!==null).length,50);
  assert.equal(error.partial.rows.find(row=>row.id==='75').scavenge,null);
  return true;
 });
 assert.deepEqual(s.offsets,[0,25,50,75,50]);
});
