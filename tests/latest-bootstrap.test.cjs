const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const source=fs.readFileSync('scripts/combined-records.js','utf8');
const moving='https://cdn.jsdelivr.net/gh/blagagrobert-cell/SimpleGeb-s-TW-scripts@codex%2Fcombined-records/scripts/combined-records.js';
const prefix='https://cdn.jsdelivr.net/gh/blagagrobert-cell/SimpleGeb-s-TW-scripts@';
const api='https://api.github.com/repos/blagagrobert-cell/SimpleGeb-s-TW-scripts/git/ref/heads/release/combined-records';
const key='__sgCombinedRecordsLatestV1';
const shaA='a'.repeat(40),shaB='b'.repeat(40);
const release=sha=>({ref:'refs/heads/release/combined-records',object:{type:'commit',sha,url:'https://untrusted.example/ignored'}});
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function deferred(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};}

function setup({src=moving+'?v=1',existing=false,fetch:read=async()=>({ok:true,status:200,json:async()=>release(shaA)})}={}){
 const calls=[],scripts=[],alerts=[],redirects=[],timers=new Map();let sequence=0,scrolls=0;
 const panel={scrollIntoView(){scrolls++;}};
 const document={currentScript:src===null?null:{src},getElementById:id=>existing&&id==='sg-combined-records'?panel:null,
  createElement:tag=>{assert.equal(tag,'script');return {remove(){this.removed=true;}};},head:{appendChild:script=>scripts.push(script)}};
 const window={document,AbortController,location:{href:'https://en999.tribalwars.net/game.php?village=88&t=secret&screen=overview',assign:url=>redirects.push(url)},
  fetch:(...args)=>{calls.push(args);return read(...args);},alert:message=>alerts.push(message),
  setTimeout:(fn,ms)=>{const id=++sequence;timers.set(id,{fn,ms});return id;},clearTimeout:id=>timers.delete(id)};
 const context=vm.createContext({window,URL,Date:{now:()=>1700000000000}},{codeGeneration:{strings:false,wasm:false}});
 const run=script=>{if(script!==undefined)document.currentScript=script;vm.runInContext(source,context,{timeout:1000});};
 const expire=()=>{const entries=[...timers.values()];assert.ok(entries.length);for(const {fn,ms} of entries){assert.equal(ms,20000);fn();}};
 return {window,document,calls,scripts,alerts,redirects,timers,run,expire,scrolls:()=>scrolls};
}
async function load(x){await tick();assert.equal(x.scripts.length,1);const script=x.scripts[0];x.run(script);script.onload();await tick();return script;}

test('moving quickbar resolves the validated release without executing its cached runtime',async()=>{
 const x=setup();x.run();assert.equal(x.calls.length,1);assert.equal(x.redirects.length,0);
 const [url,options]=x.calls[0];assert.equal(new URL(url).origin,'https://api.github.com');assert.equal(url.split('?')[0],api);
 assert.equal(options.cache,'no-store');assert.equal(options.credentials,'omit');assert.equal(options.referrerPolicy,'no-referrer');assert.equal(options.redirect,'error');
 assert.equal(options.headers,undefined);assert.equal(options.signal.aborted,false);assert.doesNotMatch(url,/secret|village|en999/);
 const script=await load(x);assert.equal(script.src,prefix+shaA+'/scripts/combined-records.js');assert.equal(script.crossOrigin,'anonymous');assert.equal(script.referrerPolicy,'no-referrer');
 assert.equal(script.removed,true);assert.equal(x.redirects.length,1);assert.equal(x.calls.length,1);assert.equal(x.timers.size,0);assert.equal(x.window[key],undefined);assert.deepEqual(x.alerts,[]);
});

test('the same cached bootstrap resolves a newer pointer on a later launch with a distinct query',async()=>{
 let sha=shaA;const x=setup({fetch:async()=>({ok:true,json:async()=>release(sha)})});x.run();await load(x);
 sha=shaB;x.document.currentScript={src:moving+'?v=1'};x.run();await tick();assert.equal(x.scripts.length,2);
 assert.equal(x.scripts[1].src,prefix+shaB+'/scripts/combined-records.js');assert.notEqual(x.calls[0][0],x.calls[1][0]);
 x.run(x.scripts[1]);x.scripts[1].onload();await tick();assert.equal(x.calls.length,2);assert.equal(x.redirects.length,2);assert.equal(x.timers.size,0);
});

test('encoded and decoded branch paths select the bootstrap while unrelated origins and paths remain standalone',async()=>{
 for(const src of [moving,moving.replace('%2F','/')+'?v=2']){const x=setup({src});x.run();assert.equal(x.calls.length,1);await load(x);}
 for(const src of [moving.replace('cdn.jsdelivr.net','cdn.jsdelivr.net.evil.example'),moving.replace('https:','http:'),moving.replace('combined-records.js','another.js'),prefix+shaA+'/scripts/combined-records.js',null]){
  const x=setup({src});x.run();assert.equal(x.calls.length,0);assert.equal(x.redirects.length,1);
 }
});

test('CommonJS retains standalone helper exports without resolving a release',()=>{
 const context={module:{exports:{}},URL};vm.runInNewContext(source,context,{timeout:1000,codeGeneration:{strings:false,wasm:false}});
 assert.equal(typeof context.module.exports.mount,'function');assert.equal(typeof context.module.exports.loadRankings,'function');
});

test('an immutable latest-loader resolves a fresh release on each page without changing its saved URL',async()=>{
 const saved=prefix+shaA+'/scripts/combined-records.js?sg_latest=1';
 for(const sha of [shaA,shaB]){
  const x=setup({src:saved,fetch:async()=>({ok:true,json:async()=>release(sha)})});x.run();
  assert.equal(x.calls.length,1);await tick();assert.equal(x.scripts[0].src,prefix+sha+'/scripts/combined-records.js');
  await load(x);assert.equal(x.calls.length,1);assert.equal(x.redirects.length,1);
 }
 for(const src of [saved.replace('sg_latest=1','sg_latest=0'),saved.replace('cdn.jsdelivr.net','other.example')]){
  const x=setup({src});x.run();assert.equal(x.calls.length,0);assert.equal(x.redirects.length,1);
 }
});

test('an existing panel is focused without metadata requests or replacement',()=>{
 const x=setup({existing:true});x.run();assert.equal(x.scrolls(),1);assert.equal(x.calls.length,0);assert.equal(x.scripts.length,0);assert.equal(x.redirects.length,0);
});

test('repeated clicks share an in-flight lookup and unlock after script completion',async()=>{
 const waiting=deferred(),x=setup({fetch:()=>waiting.promise});x.run();const state=x.window[key];x.run();assert.equal(x.calls.length,1);assert.equal(x.window[key],state);
 waiting.resolve({ok:true,json:async()=>release(shaA)});await load(x);assert.equal(x.window[key],undefined);
});

for(const value of [release('not-a-sha'),{...release(shaA),ref:'refs/heads/wrong'},{...release(shaA),object:{type:'tag',sha:shaA}},{...release(shaA),object:{type:'commit',sha:'A'.repeat(40)}}])test(`invalid release metadata cannot select executable code: ${JSON.stringify(value)}`,async()=>{
 const x=setup({fetch:async()=>({ok:true,json:async()=>value})});x.run();await tick();assert.equal(x.scripts.length,0);assert.equal(x.redirects.length,0);assert.equal(x.alerts.length,1);assert.match(x.alerts[0],/release/i);assert.equal(x.window[key],undefined);assert.equal(x.timers.size,0);assert.equal(x.calls[0][1].signal.aborted,true);
});

for(const failure of ['http','network','json'])test(`${failure} lookup errors are visible without starting an older runtime`,async()=>{
 const x=setup({fetch:async()=>{if(failure==='network')throw Error('Blocked by policy');return {ok:failure!=='http',status:403,json:async()=>{if(failure==='json')throw Error('Invalid JSON');return release(shaA);}};}});
 x.run();await tick();assert.equal(x.alerts.length,1);assert.equal(x.scripts.length,0);assert.equal(x.redirects.length,0);assert.equal(x.window[key],undefined);assert.equal(x.timers.size,0);
});

test('one timeout covers lookup and response body and ignores their late completion',async()=>{
 for(const phase of ['fetch','body']){
  const waiting=deferred(),x=setup({fetch:()=>phase==='fetch'?waiting.promise:Promise.resolve({ok:true,json:()=>waiting.promise})});
  x.run();await tick();x.expire();await tick();assert.equal(x.alerts.length,1);assert.equal(x.calls[0][1].signal.aborted,true);assert.equal(x.window[key],undefined);assert.equal(x.timers.size,0);
  waiting.resolve(phase==='fetch'?{ok:true,json:async()=>release(shaA)}:release(shaA));await tick();assert.equal(x.scripts.length,0);assert.equal(x.redirects.length,0);
 }
});

test('script failure clears the in-flight gate and removes the failed tag',async()=>{
 const x=setup();x.run();await tick();const script=x.scripts[0];script.onerror();await tick();assert.equal(x.alerts.length,1);assert.equal(script.removed,true);assert.equal(x.window[key],undefined);assert.equal(x.timers.size,0);assert.equal(x.redirects.length,0);
});

test('a timed-out script cannot execute late or displace a newer launch',async()=>{
 let sha=shaA;const x=setup({fetch:async()=>({ok:true,json:async()=>release(sha)})});x.run();await tick();const old=x.scripts[0];
 x.expire();await tick();assert.equal(old.removed,true);assert.equal(x.window[key],undefined);assert.equal(x.alerts.length,1);
 x.run(old);assert.equal(x.redirects.length,0);
 sha=shaB;x.run({src:moving});await tick();const fresh=x.scripts[1],state=x.window[key];x.run(old);assert.equal(x.redirects.length,0);assert.equal(x.window[key],state);
 x.run(fresh);fresh.onload();await tick();assert.equal(x.redirects.length,1);assert.equal(x.calls.length,2);assert.equal(x.window[key],undefined);assert.equal(x.timers.size,0);
});
