const {test}=require('node:test');
const assert=require('node:assert/strict');
const {publishRelease}=require('../tools/publish-release.cjs');

const repository='blagagrobert-cell/SimpleGeb-s-TW-scripts',sha='a'.repeat(40),oldSHA='b'.repeat(40),newSHA='c'.repeat(40);
const expectedBytes=Buffer.from('/* synthetic immutable runtime */\n'),token='synthetic-ci-token';
const releaseRef='refs/heads/release/combined-records';
const reference=(ref,value)=>({ref,object:{type:'commit',sha:value}});
function response(status,value){return {status,ok:status>=200&&status<300,json:async()=>value,arrayBuffer:async()=>Buffer.isBuffer(value)?value:Buffer.from(String(value))};}
function fixture({initial=oldSHA,heads=[sha],cdn=[expectedBytes],readStatus,patchStatus=200,postWriteSHA}={}){
 const calls=[],waits=[];let pointer=initial,headIndex=0,cdnIndex=0,written=false;
 const fetch=async(url,options={})=>{
  const parsed=new URL(url),method=options.method||'GET';calls.push({url:parsed,method,...options});
  if(parsed.origin==='https://cdn.jsdelivr.net')return response(200,cdn[Math.min(cdnIndex++,cdn.length-1)]);
  assert.equal(parsed.origin,'https://api.github.com');
  if(parsed.pathname.endsWith('/git/ref/heads/codex/combined-records'))return response(200,reference('refs/heads/codex/combined-records',heads[Math.min(headIndex++,heads.length-1)]));
  if(method==='GET'&&parsed.pathname.endsWith('/git/ref/heads/release/combined-records')){
   if(readStatus)return response(readStatus,{});
   return pointer?response(200,reference(releaseRef,written&&postWriteSHA?postWriteSHA:pointer)):response(404,{});
  }
  if(method==='POST'&&parsed.pathname.endsWith('/git/refs')){pointer=JSON.parse(options.body).sha;written=true;return response(201,reference(releaseRef,pointer));}
  if(method==='PATCH'&&parsed.pathname.endsWith('/git/refs/heads/release/combined-records')){
   if(patchStatus!==200)return response(patchStatus,{});
   pointer=JSON.parse(options.body).sha;written=true;return response(200,reference(releaseRef,pointer));
  }
  throw Error(`Unexpected request ${method} ${parsed.pathname}`);
 };
 return {calls,waits,fetch,options:{repository,sha,token,expectedBytes,fetch,wait:async ms=>waits.push(ms),timeoutMs:1000,retryDelayMs:5,maxAttempts:3}};
}
const writes=x=>x.calls.filter(c=>c.method!=='GET');

test('new release is created only after immutable bytes match, then its public pointer is verified',async()=>{
 const x=fixture({initial:null,cdn:[Buffer.from('old bytes'),expectedBytes]});
 const result=await publishRelease(x.options);
 assert.deepEqual(result,{published:true,sha,unchanged:false});
 assert.deepEqual(x.waits,[5]);
 assert.equal(writes(x).length,1);assert.equal(writes(x)[0].method,'POST');
 assert.deepEqual(JSON.parse(writes(x)[0].body),{ref:releaseRef,sha});
 const cdn=x.calls.filter(c=>c.url.origin==='https://cdn.jsdelivr.net');assert.equal(cdn.length,2);
 assert.ok(cdn.every(c=>c.url.pathname===`/gh/${repository}@${sha}/scripts/combined-records.js`));
 assert.ok(cdn.every(c=>!c.headers?.Authorization));
 assert.ok(x.calls.filter(c=>c.url.origin==='https://api.github.com').every(c=>c.headers.Authorization===`Bearer ${token}`));
 const reads=x.calls.filter(c=>c.url.origin==='https://api.github.com'&&c.method==='GET');assert.equal(new Set(reads.map(c=>c.url.search)).size,reads.length);
 assert.ok(x.calls.indexOf(writes(x)[0])>x.calls.indexOf(cdn[1]));
 assert.equal(x.calls.at(-1).method,'GET');assert.match(x.calls.at(-1).url.pathname,/git\/ref\/heads\/release/);
});

test('an existing pointer advances with fast-forward-only semantics',async()=>{
 const x=fixture();assert.deepEqual(await publishRelease(x.options),{published:true,sha,unchanged:false});
 assert.equal(writes(x).length,1);assert.equal(writes(x)[0].method,'PATCH');
 assert.deepEqual(JSON.parse(writes(x)[0].body),{sha,force:false});
});

test('a pointer already at this commit is still byte-verified and needs no write',async()=>{
 const x=fixture({initial:sha});assert.deepEqual(await publishRelease(x.options),{published:true,sha,unchanged:true});
 assert.equal(writes(x).length,0);assert.equal(x.calls.filter(c=>c.url.origin==='https://cdn.jsdelivr.net').length,1);
});

test('an obsolete run does not publish or fetch its source',async()=>{
 const x=fixture({heads:[newSHA]});assert.deepEqual(await publishRelease(x.options),{published:false,reason:'superseded'});
 assert.equal(x.calls.length,1);assert.equal(writes(x).length,0);
});

test('a newer push during immutable verification prevents the old run publishing',async()=>{
 const x=fixture({heads:[sha,newSHA]});assert.deepEqual(await publishRelease(x.options),{published:false,reason:'superseded'});
 assert.equal(writes(x).length,0);assert.equal(x.calls.filter(c=>c.url.origin==='https://cdn.jsdelivr.net').length,1);
});

test('mismatched immutable bytes exhaust bounded retries without changing the release pointer',async()=>{
 const x=fixture({cdn:[Buffer.from('stale')]});
 await assert.rejects(publishRelease(x.options),/immutable CDN source did not match/i);
 assert.equal(writes(x).length,0);assert.equal(x.calls.filter(c=>c.url.origin==='https://cdn.jsdelivr.net').length,3);assert.deepEqual(x.waits,[5,5]);
});

test('a forbidden release read is not mistaken for a missing pointer',async()=>{
 const x=fixture({readStatus:403});await assert.rejects(publishRelease(x.options),/release reference.*HTTP 403/i);assert.equal(writes(x).length,0);
});

test('a rejected fast-forward update fails without retrying as a forced update',async()=>{
 const x=fixture({patchStatus:422});await assert.rejects(publishRelease(x.options),/release reference.*HTTP 422/i);
 assert.equal(writes(x).length,1);assert.equal(JSON.parse(writes(x)[0].body).force,false);
});

test('publication fails if the pointer readback differs from the verified commit',async()=>{
 const x=fixture({postWriteSHA:newSHA});await assert.rejects(publishRelease(x.options),/release pointer did not match/i);assert.equal(writes(x).length,1);
});

test('repository, SHA, token and expected bytes are validated before any HTTP request',async()=>{
 for(const override of [{repository:'other/repo'},{sha:'main'},{sha:sha+'\n'},{token:''},{expectedBytes:Buffer.alloc(0)}]){
  const x=fixture();await assert.rejects(publishRelease({...x.options,...override}),/invalid|missing/i);assert.equal(x.calls.length,0);
 }
});

test('malformed public reference data cannot select or publish a different source',async()=>{
 for(const value of [reference('refs/heads/another-branch',sha),{ref:'refs/heads/codex/combined-records',object:{type:'tag',sha}},reference('refs/heads/codex/combined-records',sha+'\n')]){
  const x=fixture();await assert.rejects(publishRelease({...x.options,fetch:async(url,options)=>{
   x.calls.push({url:new URL(url),method:'GET',...options});return response(200,value);
  }}),/invalid source reference/i);assert.equal(x.calls.length,1);assert.equal(writes(x).length,0);
 }
});

test('failed immutable responses are discarded before bounded retries',async()=>{
 const x=fixture();let discarded=0;
 await assert.rejects(publishRelease({...x.options,fetch:async(url,options)=>new URL(url).origin==='https://cdn.jsdelivr.net'?{ok:false,status:404,body:{cancel:async()=>discarded++}}:x.fetch(url,options)}),/immutable CDN source did not match/i);
 assert.equal(discarded,3);assert.equal(writes(x).length,0);
});

test('a timed-out immutable body is aborted and cannot advance the pointer',async()=>{
 const x=fixture();let bodyAborted=false;
 const fetch=async(url,options)=>{
  if(new URL(url).origin!=='https://cdn.jsdelivr.net')return x.fetch(url,options);
  return {ok:true,status:200,arrayBuffer:()=>new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>{bodyAborted=true;reject(Error('aborted'));},{once:true}))};
 };
 await assert.rejects(publishRelease({...x.options,fetch,timeoutMs:5,maxAttempts:1}),/immutable CDN source did not match/i);
 assert.equal(bodyAborted,true);assert.equal(writes(x).length,0);
});
