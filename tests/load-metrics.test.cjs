const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {loadRankings}=require('../scripts/combined-records.js');
const base='https://en999.tribalwars.net/game.php?screen=ranking&mode=in_a_day';
function page(type){return `<select><option value="scavenge" ${type==='scavenge'?'selected':''}>Scavenged</option><option value="loot_res" ${type==='loot_res'?'selected':''}>Plundered</option></select><table id="in_a_day_ranking_table"><tr><th>Rank</th><th>Name</th><th>Tribe</th><th>Score</th><th>Date</th></tr><tr><td>1</td><td><a href="?screen=info_player&id=1">Player</a></td><td></td><td>10</td><td>yesterday</td></tr></table><table></table>`;}
function harness(){let now=0;const calls=[],reports=[],documents=[];return {calls,reports,advance:ms=>{now+=ms;},close:()=>documents.forEach(dom=>dom.window.close()),options:{url:base,includeVillages:false,concurrency:1,delay:0,clock:()=>now,onMetrics:m=>reports.push(m),fetch:async url=>{calls.push(url);now+=7;return {ok:true,url,text:async()=>{now+=3;return page(new URL(url).searchParams.get('type'));}};},parseHTML:html=>{now+=5;const dom=new JSDOM(html);documents.push(dom);return dom.window.document;}}};}

test('one final metrics report separates response, parsing and preview callback time without extra requests',async()=>{
 const h=harness();try{
 const rows=await loadRankings({...h.options,onPreview:()=>h.advance(13)});
 assert.equal(rows[0].total,20);assert.equal(h.calls.length,2);assert.equal(new Set(h.calls).size,2,'preview seed pages must remain reused');
 assert.deepEqual(h.reports,[{requests:2,responseMs:20,parseMs:10,mergeMs:0,previews:2,maxInFlight:1,elapsedMs:56}]);
 }finally{h.close();}
});

test('merge timing covers preview and final merges while excluding expensive preview observers',async()=>{
 const h=harness();try{
 await loadRankings({...h.options,clock:()=>{h.advance(1);return h.options.clock();},onPreview:()=>h.advance(100)});
 assert.equal(h.reports[0].previews,2);assert.equal(h.reports[0].mergeMs,3,'two preview merges and the final merge are individually timed');
 assert.ok(h.reports[0].elapsedMs>=230,'elapsed time still includes preview callbacks');
 }finally{h.close();}
});

test('failed HTTP responses contribute response time without inventing parse time',async()=>{
 const h=harness();try{
 await assert.rejects(loadRankings({...h.options,fetch:async()=>{h.advance(12);return {ok:false,status:503};}}),/503/);
 assert.deepEqual(h.reports,[{requests:1,responseMs:12,parseMs:0,mergeMs:0,previews:0,maxInFlight:1,elapsedMs:12}]);
 }finally{h.close();}
});

test('failed parsing is timed and a throwing metrics observer preserves the original error',async()=>{
 const h=harness();try{
 const expected=new Error('original parse failure');
 await assert.rejects(loadRankings({...h.options,parseHTML:()=>{h.advance(5);throw expected;},onMetrics:m=>{h.reports.push(m);throw Error('observer failure');}}),error=>error===expected);
 assert.deepEqual(h.reports,[{requests:1,responseMs:10,parseMs:5,mergeMs:0,previews:0,maxInFlight:1,elapsedMs:15}]);
 }finally{h.close();}
});

test('a throwing metrics observer does not break successful loading',async()=>{
 const h=harness();try{
 const result=await loadRankings({...h.options,onMetrics:()=>{throw Error('observer failure');}});
 assert.equal(result[0].total,20);assert.equal(h.calls.length,2);
 }finally{h.close();}
});

test('cancelled loading reports once with no requests after an already-aborted signal',async()=>{
 const h=harness(),controller=new AbortController();controller.abort();try{
 await assert.rejects(loadRankings({...h.options,signal:controller.signal}),/cancel/i);
 assert.deepEqual(h.reports,[{requests:0,responseMs:0,parseMs:0,mergeMs:0,previews:0,maxInFlight:0,elapsedMs:0}]);assert.equal(h.calls.length,0);
 }finally{h.close();}
});

test('in-flight metrics include response bodies and count parallel requests',async()=>{
 const h=harness(),bodies=[];try{
 const loading=loadRankings({...h.options,concurrency:2,fetch:async url=>{h.calls.push(url);return {ok:true,url,text:()=>new Promise(resolve=>bodies.push(()=>resolve(page(new URL(url).searchParams.get('type')))))};}});
 await new Promise(resolve=>setImmediate(resolve));assert.equal(bodies.length,2);h.advance(20);for(const finish of bodies)finish();
 await loading;assert.equal(h.reports.length,1);assert.equal(h.reports[0].requests,2);assert.equal(h.reports[0].maxInFlight,2);assert.ok(h.reports[0].responseMs>=40);assert.equal(h.reports[0].parseMs,10);
 }finally{h.close();}
});
