const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const source=require('../scripts/combined-records.js');
const {mount}=require('./fixtures/isolated-panel.cjs');
const base='https://en999.tribalwars.net/game.php?village=88&screen=ranking&mode=in_a_day';
const row={id:'1',name:'Player',href:base,tribe:null,scavenge:10,loot:5,total:15,villages:1,rank:1,scavengeDate:'yesterday',lootDate:'yesterday',villagesDate:'yesterday'};
const pair={scavenge:2,loot:3,total:5,villages:1,date:'2026-12-02',time:'12:00:00'};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const exportsByFile={
 'player.txt':'1,Player,5,1,12345,1',
 'kill_att.txt':'1,1,12','kill_def.txt':'1,1,4','kill_sup.txt':'1,1,5','kill_all.txt':'1,1,21',
 'village.txt':'1,Village,500,500,1,1,0'
};
const mapURLs=Object.keys(exportsByFile).map(file=>new URL('/map/'+file,base).href);
function html(type){return `<select>${['scavenge','loot_res','loot_vil'].map(t=>`<option value="${t}" ${t===type?'selected':''}>${t}</option>`).join('')}</select><p>My score today: <b>1</b></p><table id="in_a_day_ranking_table"><tr><th>Rank</th><th>Name</th><th>Tribe</th><th>Score</th><th>Date</th></tr></table><table></table><span id="serverDate">02/12/2026</span><span id="serverTime">12:00:00</span>`;}
function setup(loader=async()=>[row],todayLoader=async()=>pair){
 const dom=new JSDOM('<div id="content_value"></div>',{url:base}),w=dom.window;
 w.game_data={player:{id:99,name:'Viewer'}};
 let now=0,id=0,reads=0,writes=0;const starts=[],urls=[],timers=new Map();
 Object.defineProperty(w.performance,'now',{value:()=>now});
 w.setTimeout=(fn,ms)=>{const key=++id;timers.set(key,fn);now+=ms;queueMicrotask(()=>{if(timers.delete(key))fn();});return key;};
 w.clearTimeout=key=>timers.delete(key);
 w.fetch=async url=>{
  starts.push(now);urls.push(url);
  const {pathname,searchParams}=new URL(url);
  return {ok:true,status:200,url,text:async()=>pathname==='/game.php'?html(searchParams.get('type')):exportsByFile[pathname.slice(5)]};
 };
 mount(w,{read:async()=>{reads++;return null;},write:async()=>{writes++;}},loader,todayLoader);
 const panel=w.document.querySelector('section');
 const action=name=>panel.querySelector('[data-action="'+name+'"]');
 return {w,panel,action,starts,urls,advance:ms=>{now+=ms;},wait:async ms=>{now+=ms;},counts:()=>({reads,writes})};
}

test('Settings explain the fixed limits without offering speed controls or starting a collection',async()=>{
 const x=setup();try{
  await tick();const before=x.counts(),settings=x.panel.querySelector('[data-role="settings"]');
  settings.open=true;await tick();
  assert.equal(settings.querySelector('[data-role="request-limits"]').textContent,'300 ms between requests · 3 simultaneous requests max.');
  assert.equal(x.panel.querySelector('[data-field="request-interval"],[data-field="maximum-requests"]'),null);
  assert.deepEqual(x.counts(),before);assert.deepEqual(x.starts,[]);
 }finally{x.w.close();}
});

test('direct personal reads cannot bypass the 300 ms minimum or shorten a slower caller interval',async()=>{
 for(const delay of [0,450]){
  const x=setup();
  try{
   const interval=Math.max(300,delay);
   await source.loadPersonalToday({url:base,delay,clock:()=>x.w.performance.now(),wait:x.wait,fetch:x.w.fetch,
    parseHTML:text=>new x.w.DOMParser().parseFromString(text,'text/html')});
   assert.deepEqual(x.starts,[0,interval,2*interval]);
  }finally{x.w.close();}
 }
});

test('the 300 ms interval spans rankings, exports and the handoff to Refresh today',async()=>{
 let x; x=setup(async options=>{assert.equal(options.delay,300);assert.equal(options.concurrency,3);await options.fetch(base+'&type=scavenge');x.advance(50);return [row];},options=>source.loadPersonalToday({...options,wait:x.wait}));
 try{
  await tick();await x.action('load').onclick();
  await x.action('refresh-today').onclick();
  assert.deepEqual(x.starts,Array.from({length:1+mapURLs.length+3},(_,i)=>i*300));
  assert.deepEqual(x.urls.slice(1,1+mapURLs.length),mapURLs);
  assert.ok(x.panel.querySelector('[data-field="continent"] option[value="55"]'));
 }finally{x.w.close();}
});

test('load and repeat refreshes keep the same limits and exclude simultaneous personal jobs',async()=>{
 let options,finish,todayFinish;const x=setup(o=>{options=o;return new Promise(resolve=>finish=resolve);},()=>new Promise(resolve=>todayFinish=resolve));
 try{
  await tick();
  for(const name of ['load','refresh']){
   options=null;x.action(name).click();await tick();
   assert.equal(options.delay,300);assert.equal(options.concurrency,3);
   assert.equal(x.action('refresh-today').disabled,true);
   finish([row]);await tick();assert.equal(x.action('refresh-today').disabled,false);
  }
  x.action('refresh-today').click();await tick();assert.equal(x.action('refresh').disabled,true);
  x.action('cancel').click();todayFinish(pair);await tick();assert.equal(x.action('refresh').disabled,false);
 }finally{x.w.close();}
});

test('cancellation and failure unlock the controls for subsequent jobs',async()=>{
 let mainOptions,todayOptions,finishMain,finishToday;
 const x=setup(options=>{mainOptions=options;return new Promise(resolve=>finishMain=resolve);},options=>{todayOptions=options;return new Promise((resolve,reject)=>finishToday=reject);});
 try{
  await tick();const villages=x.panel.querySelector('[data-field="include-villages"]');
  x.action('load').click();assert.equal(villages.disabled,true);assert.equal(mainOptions.delay,300);
  x.action('cancel').click();assert.equal(mainOptions.signal.aborted,true);finishMain([row]);await tick();assert.equal(villages.disabled,false);
  x.action('refresh-today').click();assert.equal(villages.disabled,true);assert.equal(todayOptions.delay,300);
  finishToday(new Error('Unavailable'));await tick();assert.equal(villages.disabled,false);assert.equal(x.action('load').disabled,false);
  assert.match(x.panel.querySelector('[data-role="today-status"]').textContent,/Unavailable/);
 }finally{x.w.close();}
});

test('Today-to-main and resource-only village supplement both use the 300 ms interval',async()=>{
 let x;const todayOptions=[];
 x=setup(async options=>{
  assert.equal(options.delay,300);await options.fetch(base+'&type=scavenge');
  for(const type of ['scavenge','loot_res'])options.onFirstPage({type,document:new x.w.DOMParser().parseFromString(html(type),'text/html')});
  x.advance(25);return [row];
 },async options=>{todayOptions.push(options);return source.loadPersonalToday({...options,wait:x.wait});});
 try{
  await tick();await x.action('refresh-today').onclick();
  x.panel.querySelector('[data-field="include-villages"]').checked=false;
  await x.action('load').onclick();
  assert.deepEqual(x.starts,Array.from({length:3+1+1+mapURLs.length},(_,i)=>i*300));
  assert.deepEqual(x.urls.slice(5),mapURLs);
  assert.ok(x.panel.querySelector('[data-field="continent"] option[value="55"]'));assert.equal(todayOptions.length,2);
  assert.equal(todayOptions[1].delay,300);assert.equal(todayOptions[1].initialValues.size,2);
  assert.equal(x.counts().writes,1);
 }finally{x.w.close();}
});
