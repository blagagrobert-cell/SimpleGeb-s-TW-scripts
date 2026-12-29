'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const requestClock=require('./fixtures/request-clock.cjs');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const url='https://synthetic-world.invalid/game.php?screen=ranking&mode=in_a_day';

// A single worker makes the three shared verifications deterministic. The last
// category is still queued when a fourth short page needs a decision.
function fixture(t,edition,change=()=>{},size=25){
 const dom=new JSDOM(''),parser=new dom.window.DOMParser(),seen=[],previews=[];
 t.after(()=>dom.window.close());
 const fetch=async target=>{
  const params=new URL(target).searchParams,type=params.get('type'),offset=Number(params.get('offset'));
  const page=offset/size;
  seen.push(type+':'+page);
  const rows=Array.from({length:size},(_,i)=>({id:offset+i+1,rank:offset+i+1,score:999-offset-i}));
  if(type==='scavenge'&&page===1||type==='loot_res'&&[1,3,5].includes(page))rows.pop();
  const response=change(type,page,rows);
  if(response)return response;
  const body=rows.map(({id,rank,score})=>'<tr><td>'+rank+'</td><td><a href="?screen=info_player&id='+id+'">Player '+id+'</a></td><td></td><td>'+score+'</td><td>today</td></tr>').join('');
  const next=page<6?'<a href="?screen=ranking&mode=in_a_day&type='+type+'&offset='+(offset+size)+'">next</a>':'';
  return {ok:true,status:200,url:target,text:async()=>'<select><option selected value="'+type+'"></option></select><table id="in_a_day_ranking_table"><tr>'+'<th>x</th>'.repeat(5)+'</tr>'+body+'</table><table><tr><td>'+next+'</td></tr></table>'};
 };
 const load=(options={})=>edition.loadRankings({url,fetch,...requestClock(),concurrency:1,allowPartial:true,
  parseHTML:text=>parser.parseFromString(text,'text/html'),onPreview:p=>previews.push(p),...options});
 return {load,seen,previews};
}

for(const [name,edition] of [['Development',development],['Library',library]]){
 test(name+' resumes after the next short page directly follows a verified missing rank',async t=>{
  const s=fixture(t,edition,(type,page,rows)=>{
   if(type!=='loot_res')return;
   if(page===4)rows.pop();
   if(page===5)rows.push({id:150,rank:150,score:850});
  });
  await assert.rejects(s.load(),error=>{
   const p=error.partial;
   assert.equal(p.totalPages,21);
   assert.equal(p.gaps.at(-2).rank,100);
   assert.deepEqual(p.gaps.at(-1),{type:'loot_res',offset:100,rank:null,missing:null,reason:'budget',skipped:true});
   const byId=new Map(p.rows.map(row=>[Number(row.id),row]));
   for(let id=100;id<=125;id++)assert.equal(byId.get(id).loot,null);
   assert.equal(byId.get(126).loot,874);
   assert.equal(byId.get(175).loot,825);
   return true;
  });
  assert.equal(s.seen.length,24);
 });
 test(name+' skips an entire unchecked short page and retains the verified tail without another request',async t=>{
  const s=fixture(t,edition);
  await assert.rejects(s.load(),error=>{
   assert.equal(error.code,'INCOMPLETE_RANKING');
   const p=error.partial;
   assert.equal(p.complete,false);
   assert.equal(p.totalPages,21);
   assert.equal(p.loadedPages,21);
   assert.deepEqual(p.completedSources,{scavenge:false,loot_res:false,loot_vil:true});
   assert.deepEqual(p.gaps.slice(0,3),[
    {type:'scavenge',offset:25,rank:50,missing:1},
    {type:'loot_res',offset:25,rank:50,missing:1},
    {type:'loot_res',offset:75,rank:100,missing:1}
   ]);
   assert.equal(p.gaps.length,4);
   const {detail,...gap}=p.gaps[3];
   assert.deepEqual(gap,{type:'loot_res',offset:125,rank:null,missing:null,reason:'budget',skipped:true});
   const byId=new Map(p.rows.map(row=>[Number(row.id),row]));
   for(let id=126;id<=150;id++){
    const row=byId.get(id);
    assert.equal(row.loot,null);
    assert.equal(row.pending.total,true);
    assert.equal(row.total,row.scavenge);
   }
   for(const preview of s.previews)for(const row of preview.rows){
    if(+row.id>=126&&+row.id<=150)assert.equal(row.loot,null);
   }
   assert.equal(byId.get(175).loot,825);
   assert.equal(byId.get(175).villages,825);
   return true;
  });
  assert.equal(s.seen.length,24);
  assert.deepEqual(s.seen.filter((item,i)=>s.seen.indexOf(item)!==i),['scavenge:1','loot_res:1','loot_res:3']);
 });
}

for(const [scenario,change] of [
 ['unknown position',(page,rows)=>{if(page===5)rows[0].rank='?';}],
 ['tied boundary',(page,rows)=>{if(page===5)rows[0].score=985;}],
 ['duplicate player',(page,rows)=>{if(page===5)rows[0].id=2;}],
 ['successor inversion',(page,rows)=>{if(page===6)rows[0].score=999;}]
]){
 test('unsafe budget stop isolates plunder and finishes queued rankings with '+scenario,async t=>{
  const s=fixture(t,library,(type,...args)=>{if(type==='loot_res')change(...args);},3);
  await assert.rejects(s.load(),error=>{
   assert.equal(error.code,'INCOMPLETE_RANKING');
   const p=error.partial,gap=p.gaps.at(-1);
   assert.equal(p.completedSources.loot_vil,true);
   assert.equal(p.totalPages,null);
   assert.equal(gap.reason,'budget');
   assert.equal(gap.offset,15);
   assert.equal(gap.skipped,undefined);
   assert.ok(gap.detail?.length>0&&gap.detail.length<=256);
   const last=p.rows.find(row=>row.id==='21');
   assert.equal(last.loot,null);
   assert.equal(last.villages,979);
   return true;
  });
  assert.equal(s.seen.length,24);
 });
}

test('a later transport failure overrides a recoverable local stop',async t=>{
 const s=fixture(t,development,(type,page,rows)=>{
  if(type==='loot_res'&&page===5)rows[0].rank='?';
  if(type==='loot_vil'&&page===1)throw new Error('transfer failed');
 },3);
 await assert.rejects(s.load(),error=>!error.partial&&/transfer failed/.test(error.message));
});

test('a later HTTP 429 takes precedence over a local stop without retrying the throttled category',async t=>{
 const s=fixture(t,library,(type,page,rows)=>{
  if(type==='loot_res'&&page===5)rows[0].rank='?';
  if(type==='loot_vil'&&page===1)return {ok:false,status:429,headers:new Headers()};
 },3);
 await assert.rejects(s.load(),error=>error.code==='RATE_LIMITED'&&!error.partial);
 assert.ok(s.seen.indexOf('loot_res:6')<s.seen.indexOf('loot_vil:1'));
 assert.deepEqual(s.seen.filter(item=>item.startsWith('loot_vil:')),['loot_vil:0','loot_vil:1']);
});
