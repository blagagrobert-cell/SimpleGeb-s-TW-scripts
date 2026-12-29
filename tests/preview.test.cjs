const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {loadRankings}=require('../scripts/combined-records.js');
const base='https://en999.tribalwars.net/game.php?village=7&screen=ranking&mode=in_a_day';
function page(type,offset,records,size=2) {
 const rows=records.slice(offset,offset+size);
 return `<select>${['scavenge','loot_res','loot_vil'].map(t=>`<option value="${t}" ${t===type?'selected':''}>${t}</option>`).join('')}</select><table id="in_a_day_ranking_table"><tr><th>Rank</th><th>Name</th><th>Tribe</th><th>Score</th><th>Date</th></tr>${rows.map(([id,score],i)=>`<tr><td>${offset+i+1}</td><td><a href="?screen=info_player&id=${id}">Example ${id}</a></td><td></td><td>${score}</td><td>yesterday</td></tr>`).join('')}</table><table><tr><td>${offset+size<records.length?`<a href="?screen=ranking&mode=in_a_day&type=${type}&offset=${offset+size}">next</a>`:''}</td></tr></table>`;
}
function server(data,{size=2,work=120}={}) {
 let time=0;const calls=[];
 return {calls,clock:()=>time,wait:ms=>{time+=ms;},fetch:async(url)=>{const u=new URL(url),type=u.searchParams.get('type'),offset=Number(u.searchParams.get('offset'));calls.push(`${type}:${offset}`);time+=work;return {ok:true,url,text:async()=>page(type,offset,data[type]||[],size)};}};
}
const parseHTML=html=>new JSDOM(html).window.document;
// Keep a real zero in the first preview without an impossible increase on page two.
const data={scavenge:[['1',100],['2',0],['3',0],['4',0]],loot_res:[['3',30],['4',20],['1',10]],loot_vil:[['9',99],['1',5],['2',2]]};
test('preview seeds all first pages before continuing, marks unknown components, and preserves definitive results without extra requests',async()=>{
 const s=server(data),previews=[];let callsAtFirst;
 const result=await loadRankings({url:base,fetch:s.fetch,parseHTML,clock:s.clock,wait:s.wait,onPreview:snapshot=>{if(!previews.length)callsAtFirst=s.calls.slice();previews.push(snapshot);}});
 assert.deepEqual(callsAtFirst,['scavenge:0','loot_res:0','loot_vil:0']);
 const first=previews[0],player1=first.rows.find(r=>r.id==='1'),player2=first.rows.find(r=>r.id==='2'),player3=first.rows.find(r=>r.id==='3');
 assert.equal(first.complete,false);assert.deepEqual(first.completedSources,{scavenge:false,loot_res:false,loot_vil:false});
 assert.equal(first.rows.some(r=>r.id==='9'),false);
 assert.deepEqual(player1.pending,{scavenge:false,loot:true,villages:false,total:true});
 assert.equal(player2.scavenge,0);assert.equal(player2.pending.scavenge,false);assert.equal(player2.pending.loot,true);assert.equal(player2.pending.villages,true);
 assert.equal(player3.pending.scavenge,true);assert.equal(player3.pending.loot,false);
 const legacy=server(data);const expected=await loadRankings({url:base,fetch:legacy.fetch,parseHTML,clock:legacy.clock,wait:legacy.wait});
 assert.deepEqual(result,expected);assert.deepEqual([...s.calls].sort(),[...legacy.calls].sort());
 assert.equal(new Set(s.calls).size,s.calls.length);assert.ok(previews.every(p=>p.complete===false));
});
test('absence becomes known zero only after that source is completely traversed',async()=>{
 const s=server(data),previews=[];
 await loadRankings({url:base,fetch:s.fetch,parseHTML,clock:s.clock,wait:s.wait,onPreview:p=>previews.push(p)});
 const scavDone=previews.find(p=>p.completedSources.scavenge);
 assert.ok(scavDone);
 const lootDone=previews.find(p=>p.completedSources.loot_res);
 assert.ok(lootDone);const player2=lootDone.rows.find(r=>r.id==='2');
 assert.equal(player2.loot,0);assert.equal(player2.pending.loot,false);assert.equal(player2.pending.total,false);
 assert.equal(lootDone.rows.find(r=>r.id==='1').total,110);
});
test('previews are throttled to page batches and time, with explicit category transitions',async()=>{
 const many=Array.from({length:44},(_,i)=>[String(i+1),1000-i]);
 const s=server({scavenge:many,loot_res:[['1',1]],loot_vil:[['1',1]]},{size:2,work:120}),events=[];
 await loadRankings({url:base,fetch:s.fetch,parseHTML,clock:s.clock,wait:s.wait,onPreview:p=>events.push({snapshot:p,time:s.clock()})});
 assert.equal(events[0].snapshot.loadedPages,0);
 // Other sources may complete before the longer source's next throttled batch.
 // Ordinary updates retain the previous source-completion mask; transitions force an update.
 const ordinary=events.map((event,index)=>({event,previous:events[index-1]})).filter(({event,previous})=>previous && JSON.stringify(event.snapshot.completedSources)===JSON.stringify(previous.snapshot.completedSources));
 assert.ok(ordinary.length>=1);
 for(const {event,previous} of ordinary) {assert.ok(event.snapshot.loadedPages-previous.snapshot.loadedPages>=10);assert.ok(event.time-previous.time>=1000);}
 assert.ok(events.some(e=>Object.values(e.snapshot.completedSources).some(Boolean)));
 assert.ok(events.every(e=>!Object.values(e.snapshot.completedSources).every(Boolean)));
});
test('cancelled preview load never emits complete data and stops further requests',async()=>{
 const s=server(data),controller=new AbortController(),previews=[];
 await assert.rejects(loadRankings({url:base,fetch:s.fetch,parseHTML,delay:0,signal:controller.signal,onPreview:p=>{previews.push(p);controller.abort();}}),/cancel|abort/i);
 assert.equal(s.calls.length,3);assert.equal(previews.length,1);assert.equal(previews[0].complete,false);
});
test('a failed source after initial preview rejects without promoting any preview to complete',async()=>{
 const s=server(data),previews=[];
 await assert.rejects(loadRankings({url:base,parseHTML,delay:0,onPreview:p=>previews.push(p),fetch:async(url)=>new URL(url).searchParams.get('offset')==='2'?{ok:false,status:503}:s.fetch(url)}),/503/);
 assert.equal(previews.length,1);assert.equal(previews[0].complete,false);
});
