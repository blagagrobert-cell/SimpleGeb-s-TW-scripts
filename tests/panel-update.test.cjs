const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {JSDOM}=require('jsdom'),{mount}=require('./fixtures/isolated-panel.cjs');
const source=fs.readFileSync('scripts/combined-records.js','utf8'),key='__sgCombinedRecordsUpdateV1',sha='a'.repeat(40);
const current=require('../package.json').version,next=current.split('.').map((n,i)=>String(Number(n)+(i===2?1:0))).join('.');
const tick=()=>new Promise(r=>setImmediate(r));
function setup({version=current,fetch,loader=async()=>[],watchLifecycle=false}={}){
 const dom=new JSDOM('<div id="content_value"></div>',{url:'https://en999.tribalwars.net/game.php?screen=ranking&mode=in_a_day',runScripts:'outside-only'}),w=dom.window,calls=[],scripts=[],timers=new Map();let id=0,entry=null;
 const channels=[];
 if(watchLifecycle){
  w.BroadcastChannel=class{
   constructor(){this.closed=false;channels.push(this);}
   postMessage(){}
   close(){this.closed=true;}
  };
  w.document.getElementById('content_value').innerHTML='<select><option selected value="scavenge"></option></select>'+
   '<p>My score today: <b id="native-score">5</b></p><table id="in_a_day_ranking_table"><tr>'+
   '<th>x</th>'.repeat(5)+'</tr></table><span id="serverDate">15/12/2026</span><span id="serverTime">09:17:00</span>';
 }
 Object.defineProperty(w.document,'currentScript',{get:()=>entry});
 w.setTimeout=(fn,ms)=>{const value=++id;timers.set(value,{fn,ms});return value;};w.clearTimeout=id=>timers.delete(id);
 w.fetch=async(url,options)=>{calls.push({url,options});if(fetch)return fetch(url,options);return {ok:true,json:async()=>url.includes('api.github.com')?{ref:'refs/heads/release/combined-records',object:{type:'commit',sha}}:{name:'simplegeb-tw-scripts',version}};};
 const append=w.document.head.appendChild.bind(w.document.head);w.document.head.appendChild=node=>{scripts.push(node);return append(node);};
 mount(w,{read:async()=>null,write:async()=>{}},loader,undefined,null,{cache:{read:async()=>null,write:async()=>{}},loader:async()=>({continents:[],players:{}})});
 const panel=w.document.getElementById('sg-combined-records'),button=panel.querySelector('[data-action="update"]'),status=panel.querySelector('[data-role="update-status"]');
 const execute=(script,{partial=false}={})=>{
  entry=script;
  let code=source.replace(`VERSION='${current}'`,`VERSION='${next}'`);
  try{
   if(partial){
    code=code.replace('editionControls.mounted();',"throw Error('Synthetic partial mount failure');");
    assert.throws(()=>w.eval(code),/Synthetic partial mount failure/);
   }else w.eval(code);
  }finally{entry=null;}
  script.onload?.();
 };
 return {dom,w,panel,button,status,calls,scripts,timers,execute,channels};
}
test('Update reports already latest without injecting code or changing the panel',async()=>{
 const x=setup();try{x.button.click();await tick();assert.match(x.status.textContent,/Already latest/);assert.equal(x.calls.length,2);assert.equal(x.scripts.length,0);assert.equal(x.button.disabled,false);assert.equal(x.w.document.getElementById('sg-combined-records'),x.panel);for(const {options}of x.calls){assert.equal(options.cache,'no-store');assert.equal(options.credentials,'omit');assert.equal(options.referrerPolicy,'no-referrer');}}finally{x.dom.window.close();}
});
for(const legacy of [false,true])test('Update replaces the old panel only after a successful '+(legacy?'legacy':'current')+' handoff',async()=>{
 const x=setup({version:next,watchLifecycle:true});
 try{
  x.button.click();await tick();
  assert.equal(x.panel.isConnected,true);
  assert.equal(x.scripts.length,1);
  assert.match(x.scripts[0].src,new RegExp('@'+sha+'/scripts/combined-records.js'));
  if(legacy)delete x.w[key].deferRemoval;
  x.execute(x.scripts[0]);await tick();
  const fresh=x.w.document.getElementById('sg-combined-records');
  assert.notEqual(fresh,x.panel);
  assert.equal(x.panel.isConnected,false);
  assert.deepEqual(x.channels.map(c=>c.closed),[true,false]);
  assert.equal(fresh.querySelector('[data-role="version"]').textContent,'v'+next);
  const status=fresh.querySelector('[data-role="update-status"]');
  assert.equal(status.textContent,'Updated to v'+next+'.');
  assert.equal(status.hidden,false);
  assert.notEqual(status.style.display,'none');
  assert.equal(x.w[key],undefined);
 }finally{x.dom.window.close();}
});
test('Update never downgrades a newer installed version',async()=>{const x=setup({version:'0.0.1'});try{x.button.click();await tick();assert.match(x.status.textContent,/older/);assert.equal(x.scripts.length,0);}finally{x.dom.window.close();}});
test('active ranking work blocks Update, and pending Update blocks imperative ranking starts',async()=>{
 let finish,calls=0;const x=setup({fetch:()=>new Promise(()=>{}),loader:()=>{calls++;return new Promise(r=>finish=r);}});try{x.panel.querySelector('[data-action="load"]').onclick();assert.equal(x.button.disabled,true);x.button.onclick();assert.equal(x.calls.length,0);finish([]);await tick();x.button.onclick();assert.equal(x.button.disabled,true);x.panel.querySelector('[data-action="load"]').onclick();assert.equal(calls,1);x.panel.querySelector('[data-action="cancel"]').click();await tick();assert.equal(x.button.disabled,false);assert.equal(x.w[key],undefined);assert.equal(x.timers.size,0);}finally{x.dom.window.close();}
});
test('HTTP errors preserve the old panel and unlock controls',async()=>{const x=setup({fetch:async()=>({ok:false,status:403})});try{x.button.click();await tick();assert.match(x.status.textContent,/HTTP 403/);assert.equal(x.panel.isConnected,true);assert.equal(x.button.disabled,false);}finally{x.dom.window.close();}});
test('Close cancels pending metadata immediately without restoring the panel on late completion',async()=>{
 let finish;const x=setup({fetch:()=>new Promise(r=>finish=r)});try{x.button.click();x.panel.querySelector('[data-action="close"]').click();await tick();assert.equal(x.w[key],undefined);assert.equal(x.timers.size,0);finish({ok:true,json:async()=>({})});await tick();assert.equal(x.panel.isConnected,false);assert.equal(x.scripts.length,0);}finally{x.dom.window.close();}
});
test('timed-out script cannot replace the preserved old panel when it executes late',async()=>{
 const x=setup({version:next});try{x.button.click();await tick();const script=x.scripts[0];for(const t of [...x.timers.values()])if(t.ms===20000)t.fn();await tick();assert.equal(x.panel.isConnected,true);assert.equal(x.button.disabled,false);x.execute(script);assert.equal(x.w.document.getElementById('sg-combined-records'),x.panel);}finally{x.dom.window.close();}
});
for(const legacy of [false,true])test('partial mount rollback preserves the old panel and its observers with '+(legacy?'legacy':'current')+' handoff',async()=>{
 const x=setup({version:next,watchLifecycle:true});
 try{
  const score=()=>x.panel.querySelector('[data-role="personal-today"] tbody td:last-child').firstChild.textContent;
  assert.equal(score(),'5');
  x.button.click();await tick();
  if(legacy)delete x.w[key].deferRemoval;
  x.execute(x.scripts[0],{partial:true});await tick();
  assert.equal(x.w.document.getElementById('sg-combined-records'),x.panel);
  assert.equal(x.panel.hidden,false);
  assert.match(x.status.textContent,/could not replace/);
  assert.equal(x.button.disabled,false);
  assert.deepEqual(x.channels.map(c=>c.closed),[false,true],'only the failed replacement was disposed');
  x.w.document.getElementById('native-score').textContent='17';await tick();
  assert.equal(score(),'17','native observation must survive rollback');
 }finally{x.dom.window.close();}
});

test('Cancel is visible only while an updater job is busy, even with native button display rules',async()=>{
 const x=setup({fetch:()=>new Promise(()=>{})});try{
 const style=x.w.document.createElement('style');style.textContent='.btn { display:inline-block; }';x.w.document.head.append(style);
 const cancel=x.panel.querySelector('[data-action="cancel"]');assert.equal(cancel.hidden,true);assert.equal(x.w.getComputedStyle(cancel).display,'none');
 x.button.click();assert.equal(cancel.hidden,false);assert.notEqual(x.w.getComputedStyle(cancel).display,'none');cancel.click();await tick();assert.equal(cancel.hidden,true);assert.equal(x.w.getComputedStyle(cancel).display,'none');assert.equal(x.button.disabled,false);
 }finally{x.dom.window.close();}
});

test('empty Update feedback reserves no heading gap and checking/result feedback remains visible',async()=>{
 let finish;const x=setup({fetch:()=>new Promise(resolve=>finish=resolve)});try{
 const style=x.w.document.createElement('style');style.textContent='small { display:inline-block; }';x.w.document.head.append(style);
 assert.equal(x.button.style.marginLeft,'0px');assert.equal(x.status.style.marginLeft,'0px');assert.equal(x.status.textContent,'');assert.equal(x.status.hidden,true);assert.equal(x.w.getComputedStyle(x.status).display,'none');
 x.button.click();assert.equal(x.status.hidden,false);assert.notEqual(x.w.getComputedStyle(x.status).display,'none');assert.match(x.status.textContent,/Checking for updates/);
 finish({ok:false,status:403});await tick();assert.match(x.status.textContent,/HTTP 403/);assert.equal(x.status.hidden,false);assert.notEqual(x.w.getComputedStyle(x.status).display,'none');
 }finally{x.dom.window.close();}
});
