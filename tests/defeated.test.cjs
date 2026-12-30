'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const paths={oda:'/map/kill_att.txt',odd:'/map/kill_def.txt',ods:'/map/kill_sup.txt',odTotal:'/map/kill_all.txt'};
const world='https://world.invalid';
const rows='1,56,68592\r\n2,10,37\r\n3,9007199254740993,0\r\n';
const response=(url,overrides={})=>({url,ok:true,status:200,headers:new Headers(),text:async()=>rows,...overrides});

test('opponents defeated values use the player ID, keep explicit zeros and leave unlisted IDs absent',()=>{
 const scores=library.parseDefeated(rows);
 assert.deepEqual([...scores],[['56',68592],['10',37],['9007199254740993',0]]);
 assert.equal(scores.get('1'),undefined);
 assert.equal(library.parseDefeated('1,98,4321').get('98'),4321);
});

test('a malformed or duplicate player invalidates the entire opponents defeated export',()=>{
 for(const bad of [
  '',null,'<html>Login</html>',rows+'\n',rows+'4,56,78',rows+'4,9,',rows+'4,11',
  '1,0,9','1,002,9','1,-4,9','1,2,9,','1,2,1.5','1,2,-1','1,2,9007199254740992',
  '-1,2,9','rank,id,score','2,2,9\n3,4,not-a-score'
 ])assert.throws(()=>library.parseDefeated(bad),/defeated/i);
});

for(const [name,api] of Object.entries({development,library})){
 test(name+' uses one public player export per category including the independent overall score',async()=>{
  assert.deepEqual(api.DEFEATED_PATHS,paths);
  const calls=[];
  for(const [field,path] of Object.entries(paths)){
   const url=world+path;
   const scores=await api.loadDefeated({field,url,fetch:async(target,options)=>{
    calls.push(target);
    assert.equal(target,url);
    assert.equal(options.credentials,'same-origin');assert.equal(options.cache,'no-store');assert.equal(options.redirect,'manual');
    return response(target);
   }});
   assert.equal(scores.get('56'),68592);
  }
  assert.deepEqual(calls,Object.values(paths).map(path=>world+path));
 });
}

test('invalid fields, mismatched paths, account parameters and pre-cancelled jobs never start reads',async()=>{
 let calls=0;
 const fetch=async url=>{calls++;return response(url);};
 for(const [field,path] of [['__proto__',paths.oda],['toString',paths.odd],['other',paths.ods],['oda',paths.odd],['odTotal','/map/kill_all_tribe.txt'],['ods',paths.ods+'?village=4']]){
  await assert.rejects(library.loadDefeated({field,url:world+path,fetch}));
 }
 await assert.rejects(library.loadDefeated({field:'oda',url:world+paths.oda,fetch,signal:AbortSignal.abort()}));
 assert.equal(calls,0);
});

test('absent support, partial, redirected and malformed responses reject without retrying or substituting zeros',async()=>{
 const url=world+paths.ods;
 for(const overrides of [{ok:false,status:404},{status:206},{url:'https://other.invalid'+paths.ods},{text:async()=>''},{text:async()=>rows+'4,7'}]){
  let calls=0;
  await assert.rejects(library.loadDefeated({field:'ods',url,fetch:async()=>{calls++;return response(url,overrides);}}));
  assert.equal(calls,1);
 }
});
