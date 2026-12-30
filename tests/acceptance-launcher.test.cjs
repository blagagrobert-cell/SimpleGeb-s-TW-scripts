const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {JSDOM}=require('jsdom');
const readme=fs.readFileSync('README.md','utf8');
const snippet=readme.match(/<!-- acceptance-launcher:start -->\s*```javascript\s*([\s\S]*?)\s*```/)?.[1];
assert.ok(snippet,'README must expose the exact tested acceptance launcher');
assert.ok(snippet.startsWith('javascript:'));
const sha='a'.repeat(40),reference={ref:'refs/heads/acceptance',object:{type:'commit',sha}};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function setup(fetch){
 const dom=new JSDOM('<div id="content_value"></div>',{url:'https://synthetic-world.invalid/game.php?screen=ranking&mode=in_a_day',runScripts:'outside-only'});
 const alerts=[],requests=[],scripts=[];
 dom.window.alert=message=>alerts.push(message);
 dom.window.fetch=(url,options)=>{requests.push({url,options});return fetch(url,options);};
 const append=dom.window.document.head.appendChild;
 dom.window.document.head.appendChild=function(node){if(node.tagName==='SCRIPT')scripts.push(node);return append.call(this,node);};
 return {dom,alerts,requests,scripts,run:()=>dom.window.eval(snippet.slice('javascript:'.length)),close:()=>dom.window.close()};
}
test('documented acceptance quickbar resolves latest ref on each launch and loads only immutable Library bytes',async()=>{
 let current=reference;
 const h=setup(async()=>({ok:true,json:async()=>current}));
 try{
  h.run();await tick();assert.equal(h.requests.length,1);const request=h.requests[0],url=new URL(request.url);
  assert.equal(url.origin,'https://api.github.com');assert.equal(url.pathname,'/repos/blagagrobert-cell/SimpleGeb-s-TW-scripts/git/ref/heads/acceptance');assert.ok(/^\d+$/.test(url.searchParams.get('launch')));
  assert.equal(request.options.cache,'no-store');assert.equal(request.options.credentials,'omit');assert.equal(request.options.referrerPolicy,'no-referrer');assert.equal(request.options.redirect,'error');
  assert.equal(h.scripts.length,1);assert.equal(h.scripts[0].src,`https://cdn.jsdelivr.net/gh/blagagrobert-cell/SimpleGeb-s-TW-scripts@${sha}/scripts/library/combined-records.js`);
  assert.equal(h.scripts[0].crossOrigin,'anonymous');assert.equal(h.scripts[0].referrerPolicy,'no-referrer');
  h.scripts[0].onload();await tick();assert.equal(h.dom.window.__sgAcceptanceLoading,false);assert.equal(h.scripts[0].isConnected,false);assert.deepEqual(h.alerts,[]);
  current={...reference,object:{type:'commit',sha:'b'.repeat(40)}};h.run();await tick();assert.equal(h.requests.length,2);assert.ok(h.scripts[1].src.includes('@'+'b'.repeat(40)+'/scripts/library/'));h.scripts[1].onload();await tick();
 }finally{h.close();}
});
test('documented acceptance quickbar refuses wrong ref/type/hash and never loads a fallback',async()=>{
 for(const value of [{...reference,ref:'refs/heads/live'},{...reference,object:{type:'tag',sha}},{...reference,object:{type:'commit',sha:'acceptance'}},{...reference,object:{type:'commit',sha:[sha]}}]){
  const h=setup(async()=>({ok:true,json:async()=>value}));try{h.run();await tick();assert.equal(h.scripts.length,0);assert.match(h.alerts[0],/Invalid acceptance reference/);assert.equal(h.dom.window.__sgAcceptanceLoading,false);}finally{h.close();}
 }
});
test('documented acceptance quickbar reports API, timeout and CDN failures and permits retry',async()=>{
 const failures=[async()=>({ok:false,status:403}),async()=>{throw Error('Network failed');},async()=>({ok:true,json:async()=>{throw Error('Invalid JSON');}})];
 for(const fetch of failures){const h=setup(fetch);try{h.run();await tick();assert.equal(h.scripts.length,0);assert.equal(h.alerts.length,1);assert.equal(h.dom.window.__sgAcceptanceLoading,false);}finally{h.close();}}
 const timeout=setup((url,options)=>new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>reject(Error('aborted')))));
 try{let expire;timeout.dom.window.setTimeout=callback=>{expire=callback;return 1;};timeout.run();expire();await tick();assert.equal(timeout.scripts.length,0);assert.match(timeout.alerts[0],/timed out/);assert.equal(timeout.dom.window.__sgAcceptanceLoading,false);}finally{timeout.close();}
 const h=setup(async()=>({ok:true,json:async()=>reference}));try{h.run();await tick();h.scripts[0].onerror();await tick();assert.match(h.alerts[0],/CDN script could not load/);assert.equal(h.scripts[0].isConnected,false);assert.equal(h.dom.window.__sgAcceptanceLoading,false);h.run();await tick();assert.equal(h.requests.length,2);h.scripts[1].onload();await tick();}finally{h.close();}
});
test('documented acceptance quickbar deduplicates launches and preserves any existing panel',async()=>{
 let resolve;const h=setup(()=>new Promise(done=>{resolve=done;}));
 try{h.run();h.run();assert.equal(h.requests.length,1);resolve({ok:true,json:async()=>reference});await tick();h.run();assert.equal(h.requests.length,1);h.scripts[0].onload();await tick();
  const panel=h.dom.window.document.createElement('section');panel.id='sg-combined-records';panel.textContent='existing';h.dom.window.document.body.appendChild(panel);h.run();assert.equal(h.requests.length,1);assert.equal(panel.textContent,'existing');assert.match(h.alerts[0],/Close the existing panel/);
 }finally{h.close();}
 const race=setup(()=>new Promise(done=>{resolve=done;}));try{race.run();const panel=race.dom.window.document.createElement('section');panel.id='sg-combined-records';race.dom.window.document.body.appendChild(panel);resolve({ok:true,json:async()=>reference});await tick();assert.equal(race.scripts.length,0);assert.equal(panel.isConnected,true);assert.match(race.alerts[0],/Close the existing panel/);assert.equal(race.dom.window.__sgAcceptanceLoading,false);}finally{race.close();}
});
