'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const requestClock=require('./fixtures/request-clock.cjs');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const url='https://synthetic-world.invalid/game.php?screen=ranking&mode=in_a_day';

// A dense tie at #8 leaves all later ranks one below their row number. A
// missing row can then pass every absolute rank check, even on first load.
function fixture(t,edition,{count=50,missing=36,persistent=false,change}={}){
 const dom=new JSDOM(''),parser=new dom.window.DOMParser();
 t.after(()=>dom.window.close());
 const roster=Array.from({length:count},(_,i)=>({id:i+1,rank:i+1,score:10000-10*(i+1)}));
 if(change)change(roster);
 else{
  roster[8].score=roster[7].score;
  for(const row of roster.slice(8))row.rank--;
 }
 const offsets=[],first=[];
 const fetch=async target=>{
  const params=new URL(target).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
  const scavenging=type==='scavenge';
  let rows=[{id:missing??1,rank:1,score:400}];
  if(scavenging){
   rows=roster.slice(offset,offset+25);
   if(persistent||!offsets.includes(offset))rows=rows.filter(row=>row.id!==missing);
   offsets.push(offset);
  }
  const body=rows.map(({id,rank,score})=>'<tr><td>'+rank+'</td><td><a href="?screen=info_player&id='+id+'">Player '+id+'</a></td><td></td><td>'+score+'</td><td>today</td></tr>').join('');
  const next=scavenging&&offset+25<count?'<a href="?screen=ranking&mode=in_a_day&type=scavenge&offset='+(offset+25)+'">next</a>':'';
  return {ok:true,status:200,url:target,text:async()=>'<select><option selected value="'+type+'"></option></select><table id="in_a_day_ranking_table"><tr>'+'<th>x</th>'.repeat(5)+'</tr>'+body+'</table><table><tr><td>'+next+'</td></tr></table>'};
 };
 const load=(options={})=>edition.loadRankings({url,fetch,...options,...requestClock(),includeVillages:false,allowPartial:true,
  parseHTML:text=>parser.parseFromString(text,'text/html'),
  onFirstPage:({type,document})=>{
   if(type==='scavenge')first.push(document.querySelectorAll('#in_a_day_ranking_table tr').length-1);
  }});
 return {load,offsets,first,roster};
}

for(const [name,edition] of [['Development',development],['Library',library]]){
 for(const [count,missing] of [[50,26],[50,36],[20,15]]){
  test(name+' rechecks a missing player '+missing+' after a dense tie on first load',async t=>{
   const s=fixture(t,edition,{count,missing});
   const rows=await s.load();
   assert.deepEqual(s.offsets,count>25?[0,25,25]:[0,0]);
   assert.deepEqual(s.first,[Math.min(count,25)]);
   assert.equal(rows.length,count);
   const player=rows.find(p=>p.id===String(missing));
   assert.equal(player.scavenge,s.roster[missing-1].score);
   assert.equal(player.total,player.scavenge+400);
  });
 }
 test(name+' keeps a disputed single page out of previews while loading other categories',async t=>{
  const s=fixture(t,edition,{count:20,missing:15,persistent:true});
  const previews=[];
  await assert.rejects(s.load({onPreview:p=>previews.push(p)}),error=>{
   assert.equal(error.code,'INCOMPLETE_RANKING');
   assert.equal(error.partial.completedSources.loot_res,true);
   assert.deepEqual(error.partial.rows.map(r=>[r.id,r.scavenge,r.total]),[['15',null,400]]);
   return true;
  });
  assert.deepEqual(s.first,[]);
  assert.deepEqual(s.offsets,[0,0]);
  assert.ok(previews.length>0&&previews.every(p=>p.rows.every(r=>r.scavenge===null)));
 });
 test(name+' keeps a persistent dense rank gap out of complete and partial scores',async t=>{
  const s=fixture(t,edition,{persistent:true});
  await assert.rejects(s.load(),error=>{
   assert.equal(error.code,'INCOMPLETE_RANKING');
   const p=error.partial;
   assert.equal(p.complete,false);
   assert.equal(p.completedSources.scavenge,false);
   assert.equal(p.gaps.some(g=>g.type==='scavenge'&&g.offset===25),true);
   assert.equal(p.rows.find(row=>row.id==='25').scavenge,9750);
   const player=p.rows.find(row=>row.id==='36');
   assert.equal(player.scavenge,null);
   assert.equal(player.pending.total,true);
   assert.equal(player.total,400);
   return true;
  });
  assert.deepEqual(s.offsets,[0,25,25]);
 });
}

for(const [label,change] of [
 ['distinct ranks',()=>{}],
 ['dense ranks continuing after a tie on the previous page',undefined],
 ['a competition tie ending at the page boundary',rows=>Object.assign(rows[24],{rank:24,score:9760})],
 ['a competition tie spanning two pages',rows=>{
  for(const row of rows.slice(24,26))Object.assign(row,{rank:24,score:9760});
 }],
 ['a dense tie spanning two pages',rows=>{
  Object.assign(rows[25],{rank:25,score:9750});
  for(const row of rows.slice(26))row.rank--;
 }],
 ['an unnumbered row at a competition tie',rows=>Object.assign(rows[25],{rank:'?',score:9750})]
]){
 test('no extra checks for '+label,async t=>{
  const s=fixture(t,library,{count:40,missing:null,change});
  assert.equal((await s.load()).length,40);
  assert.deepEqual(s.offsets,[0,25]);
 });
}
