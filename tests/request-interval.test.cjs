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
 const panel=w.document.querySelector('section'),interval=panel.querySelector('[data-field="request-interval"]');
 const select=value=>{interval.value=String(value);interval.dispatchEvent(new w.Event('change'));};
 const maximum=panel.querySelector('[data-field="maximum-requests"]');
 const selectMaximum=value=>{maximum.value=String(value);maximum.dispatchEvent(new w.Event('change'));};
 return {w,panel,interval,select,maximum,selectMaximum,starts,urls,advance:ms=>{now+=ms;},wait:async ms=>{now+=ms;},counts:()=>({reads,writes})};
}

test('descending interval selection defaults to 50 ms and changes neither requests nor cache',async()=>{
 const x=setup();try{
  await tick();assert.ok(x.interval,'request interval selector is present');assert.equal(x.interval.value,'50');
  assert.deepEqual([...x.interval.options].map(option=>option.value),['300','100','50','25']);
  assert.match(x.interval.closest('label').textContent,/Interval/);assert.equal(x.interval.getAttribute('aria-label'),'Request interval in milliseconds');
  const before=x.counts();x.select(300);await tick();assert.deepEqual(x.counts(),before);assert.deepEqual(x.starts,[]);
 }finally{x.w.close();}
});

for(const delay of [25,50,100,300])test(`${delay} ms selection controls personal starts and main-to-Today handoff`,async()=>{
 let x; x=setup(async options=>{assert.equal(options.delay,delay);assert.equal(options.concurrency,3);await options.fetch(base+'&type=scavenge');x.advance(Math.min(50,delay/2));return [row];},options=>source.loadPersonalToday({...options,wait:x.wait}));
 try{
  await tick();assert.ok(x.interval);x.select(delay);x.selectMaximum(3);await x.panel.querySelector('[data-action="load"]').onclick();
  assert.match(x.panel.querySelector('[role="status"]').textContent,new RegExp(`${delay} ms interval`));
  await x.panel.querySelector('[data-action="refresh-today"]').onclick();
  assert.deepEqual(x.starts,Array.from({length:1+mapURLs.length+3},(_,i)=>i*delay));
  assert.deepEqual(x.urls.slice(1,1+mapURLs.length),mapURLs);
  assert.ok(x.panel.querySelector('[data-field="continent"] option[value="55"]'));
  assert.equal(x.interval.disabled,false);
 }finally{x.w.close();}
});

test('descending maximum requests defaults to thirty-two and locks each active job',async()=>{
 let options,finish,todayFinish;const x=setup(o=>{options=o;return new Promise(resolve=>finish=resolve);},()=>new Promise(resolve=>todayFinish=resolve));
 try{
  await tick();assert.ok(x.maximum,'maximum requests selector is present');assert.equal(x.maximum.value,'32');
  assert.deepEqual([...x.maximum.options].map(option=>option.value),['64','32','18','6','3']);assert.match(x.maximum.closest('label').textContent,/Max requests/);assert.equal(x.maximum.getAttribute('aria-label'),'Maximum concurrent requests');
  const before=x.counts();x.selectMaximum(3);await tick();assert.deepEqual(x.counts(),before);assert.deepEqual(x.starts,[]);
  x.panel.querySelector('[data-action="load"]').click();assert.equal(options.concurrency,3);assert.equal(x.maximum.disabled,true);
  x.selectMaximum(6);assert.equal(x.maximum.value,'3');finish([row]);await tick();assert.equal(x.maximum.disabled,false);
  assert.match(x.panel.querySelector('[role="status"]').textContent,/50 ms interval; max 3 requests/);
  x.selectMaximum(6);x.panel.querySelector('[data-action="refresh"]').click();assert.equal(x.maximum.disabled,true);await tick();assert.equal(options.concurrency,6);finish([row]);await tick();assert.equal(x.maximum.disabled,false);
  assert.match(x.panel.querySelector('[role="status"]').textContent,/max 6 requests/);
  x.selectMaximum(18);x.panel.querySelector('[data-action="refresh"]').click();await tick();assert.equal(options.concurrency,18);finish([row]);await tick();assert.equal(x.maximum.disabled,false);
  assert.match(x.panel.querySelector('[role="status"]').textContent,/max 18 requests/);
  for(const maximum of [32,64]){x.selectMaximum(maximum);x.panel.querySelector('[data-action="refresh"]').click();assert.equal(x.maximum.disabled,true);await tick();assert.equal(options.concurrency,maximum);finish([row]);await tick();assert.equal(x.maximum.disabled,false);assert.match(x.panel.querySelector('[role="status"]').textContent,new RegExp(`max ${maximum} requests`));}
  x.selectMaximum(18);
  x.panel.querySelector('[data-action="refresh-today"]').click();assert.equal(x.maximum.disabled,true);x.selectMaximum(3);assert.equal(x.maximum.value,'18');
  await tick();
  x.panel.querySelector('[data-action="cancel"]').click();todayFinish(pair);await tick();assert.equal(x.maximum.disabled,false);
 }finally{x.w.close();}
});

test('each job captures its interval and unlocks selection after cancellation or failure',async()=>{
 let mainOptions,todayOptions,finishMain,finishToday;
 const x=setup(options=>{mainOptions=options;return new Promise(resolve=>finishMain=resolve);},options=>{todayOptions=options;return new Promise((resolve,reject)=>finishToday=reject);});
 try{
  await tick();assert.ok(x.interval);x.panel.querySelector('[data-action="load"]').click();
  assert.equal(x.interval.disabled,true);x.select(300);assert.equal(x.interval.value,'50');assert.equal(mainOptions.delay,50);
  x.panel.querySelector('[data-action="cancel"]').click();assert.equal(mainOptions.signal.aborted,true);finishMain([row]);await tick();assert.equal(x.interval.disabled,false);
  x.select(300);x.panel.querySelector('[data-action="refresh-today"]').click();assert.equal(x.interval.disabled,true);assert.equal(todayOptions.delay,300);
  x.select(100);assert.equal(x.interval.value,'300');finishToday(new Error('Unavailable'));await tick();assert.equal(x.interval.disabled,false);
  assert.equal(x.maximum.disabled,false);
  assert.match(x.panel.querySelector('[data-role="today-status"]').textContent,/Unavailable/);
 }finally{x.w.close();}
});

test('Today-to-main and resource-only village supplement both use the captured 100 ms interval',async()=>{
 let x;const todayOptions=[];
 x=setup(async options=>{
  assert.equal(options.delay,100);await options.fetch(base+'&type=scavenge');
  for(const type of ['scavenge','loot_res'])options.onFirstPage({type,document:new x.w.DOMParser().parseFromString(html(type),'text/html')});
  x.advance(25);return [row];
 },async options=>{todayOptions.push(options);return source.loadPersonalToday({...options,wait:x.wait});});
 try{
  await tick();assert.ok(x.interval);x.select(100);await x.panel.querySelector('[data-action="refresh-today"]').onclick();
  x.panel.querySelector('[data-field="include-villages"]').checked=false;
  await x.panel.querySelector('[data-action="load"]').onclick();
  assert.deepEqual(x.starts,Array.from({length:3+1+1+mapURLs.length},(_,i)=>i*100));
  assert.deepEqual(x.urls.slice(5),mapURLs);
  assert.ok(x.panel.querySelector('[data-field="continent"] option[value="55"]'));assert.equal(todayOptions.length,2);
  assert.equal(todayOptions[1].delay,100);assert.equal(todayOptions[1].initialValues.size,2);
  assert.equal(x.interval.disabled,false);assert.equal(x.counts().writes,1);
 }finally{x.w.close();}
});
