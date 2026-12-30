'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const base='https://synthetic.invalid/game.php?village=88&screen=ranking&mode=in_a_day';
const scores={total:150,loot:110,scavenge:40,villages:0,date:'2026-12-15',time:'09:05:00–09:05:04'};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const act=(panel,name)=>panel.querySelector('[data-action="'+name+'"]');
const status=p=>p.querySelector('[data-role=today-status]').textContent;
const details=p=>p.querySelector('[data-role=today-comparison-info]').textContent;
const values=p=>Array.from(p.querySelectorAll('[data-role=personal-today] tbody td')).slice(1).map(cell=>cell.firstChild.textContent);
const native=(type='scavenge',value=5)=>'<select><option selected value="'+type+'"></option></select><p>My score today: <b>'+value+'</b></p>'+
 '<table id="in_a_day_ranking_table"><tr>'+'<th>x</th>'.repeat(5)+'</tr></table><span id="serverDate">15/12/2026</span><span id="serverTime">09:17:00</span>';
// A simulated failure must be delivered to an active reader, after the
// asynchronous cross-tab check has finished and the reader owns its promise.
async function pendingToday(f,panel){
 const before=f.calls.length,loading=act(panel,'refresh-today').onclick();
 for(let i=0;i<100&&f.calls.length===before;i++)await tick();
 assert.equal(f.calls[before],'today');
 return {loading};
}
function fixture(t,source,options={}){
 const dom=new JSDOM('<div id="content_value">'+native()+'</div>',{url:base});
 const w=dom.window,calls=[];
 w.indexedDB=new IDBFactory();
 w.confirm=()=>true;
 w.game_data={world:'en1',player:{id:42,name:'Personal name'}};
 w.fetch=async()=>{calls.push('network');throw Error('Network forbidden');};
 const cache={read:async()=>null,write:async()=>{throw Error('Unexpected public save');}};
 function mount(edition=source){
  edition.mount(w,cache,options.loader||(()=>{throw Error('Unexpected load');}),options.todayLoader||(async()=>{
   calls.push('today');
   if(options.fail)throw Error('Offline');
   return options.result||scores;
  }));
  return w.document.querySelector('#sg-combined-records');
 }
 t.after(()=>w.close());
 return {w,calls,mount,close:()=>act(w.document,'close').click()};
}
for(const [name,source] of [['development',development],['Library',library]]){
 test(name+' reopens same-day scores with their original age, no requests and one author credit',async t=>{
  let now=Date.now();t.mock.method(Date,'now',()=>now);
  const options={},f=fixture(t,source,options);
  let p=f.mount();
  assert.deepEqual(values(p),['—','—','—','5']);
  await act(p,'refresh-today').onclick();
  const expected=['150','110','0','40'];
  assert.deepEqual(values(p),expected);
  assert.match(status(p),/Saved/);
  assert.match(details(p),/Server.*09:05:00–09:05:04/);
  f.close();
  assert.equal(f.w.localStorage.length,1);
  const key=f.w.localStorage.key(0),saved=f.w.localStorage.getItem(key);
  assert.doesNotMatch(key+saved,/Personal name|village=|game\.php|screen=|href/);
  now+=12*60000;
  f.w.history.replaceState({},'',base.replace('88','99'));
  p=f.mount();await tick();
  assert.deepEqual(values(p),expected,'the ticking clock does not freshen old page markup');
  assert.equal(status(p),'Cached 12m ago');
  assert.match(details(p),/Cached.*09:05:00–09:05:04/);
  assert.match(p.querySelector('[data-role=personal-today] [data-age]').textContent,/ 12m ago$/);
  assert.deepEqual(f.calls,['today']);
  assert.equal(p.querySelectorAll('[data-role=signature]').length,1);
  assert.equal(p.querySelector('[data-role=signature]').textContent,'Made by Simple Geb');
  f.w.document.querySelector('#content_value > p b').textContent='48';await tick();
  assert.deepEqual(values(p),['158','110','0','48']);
  assert.match(status(p),/Cached.*page/);
  assert.equal(f.w.localStorage.getItem(key),saved,'partial readings never replace the complete row');
  options.fail=true;
  await act(p,'refresh-today').onclick();
  assert.deepEqual(values(p),['158','110','0','48'],'keep the newer page value on the restored row');
  assert.match(status(p),/Cached.*page.*Offline/);
  assert.equal(f.w.localStorage.getItem(key),saved);
  options.fail=false;options.result={...scores,loot:145,total:185,time:'09:18:00'};
  await act(p,'refresh-today').onclick();
  f.close();p=f.mount();
  assert.deepEqual(values(p),['185','145','0','40']);
  assert.equal(f.calls.length,3);
  assert.equal(f.w.localStorage.length,1);
 });
}
test('restoration requires the same world, player, personal context and validated game day',async t=>{
 const f=fixture(t,development);
 await act(f.mount(),'refresh-today').onclick();f.close();
 const game=f.w.game_data,date=f.w.document.getElementById('serverDate');
 for(const [world,id,day,url] of [
  ['en2',42,'15/12/2026',base],['en1',43,'15/12/2026',base],['en1',null,'15/12/2026',base],
  ['en1',42,'15/12/2026',base+'&t=89'],['en1',42,'',base],['en1',42,'32/12/2026',base],
  ['en1',42,'16.12.2026',base]
 ]){
  game.world=world;game.player.id=id;date.textContent=day;
  f.w.history.replaceState({},'',url);
  const p=f.mount();assert.doesNotMatch(status(p),/Cached/);assert.equal(values(p)[0],'—');f.close();
 }
 assert.deepEqual(f.calls,['today']);
});
test('malformed, incomplete or inaccessible storage cannot create scores or prevent manual refresh',async t=>{
 const f=fixture(t,library);
 await act(f.mount(),'refresh-today').onclick();f.close();
 const store=f.w.localStorage,key=store.key(0),good=JSON.parse(store.getItem(key));
 for(const item of ['{',JSON.stringify({...good,loot:-1}),JSON.stringify({...good,villages:null}),
   JSON.stringify({...good,time:'25:00:00'}),JSON.stringify({...good,time:'10:00:00–09:00:00'})]){
  store.setItem(key,item);
  const p=f.mount();assert.equal(values(p)[0],'—');f.close();
 }
 Object.defineProperty(f.w,'localStorage',{get(){throw Error('Disabled');}});
 const p=f.mount();await act(p,'refresh-today').onclick();
 assert.deepEqual(values(p),['150','110','0','40']);
 assert.match(status(p),/not saved/i);
});
test('full-load personal callbacks can supply a complete row without touching the public cache',async t=>{
 const options={loader:async opts=>{
  for(const [type,score] of [['scavenge',21],['loot_res',11],['loot_vil',0]]){
   const doc=new JSDOM(native(type,score));
   opts.onFirstPage({type,document:doc.window.document});doc.window.close();
  }
  throw Error('Ranking interrupted after collecting all personal scores');
 }};
 const f=fixture(t,library,options);
 let p=f.mount();
 for(let i=0;i<100&&act(p,'load').disabled;i++)await tick();
 await act(p,'load').onclick();f.close();p=f.mount();
 assert.deepEqual(values(p),['32','11','0','21']);
 assert.match(status(p),/Cached/);assert.deepEqual(f.calls,[]);
 f.w.document.getElementById('serverDate').textContent='16/12/2026';
 f.w.dispatchEvent(new f.w.Event('focus'));
 for(let i=0;i<100&&values(p)[0]!=='—';i++)await tick();
 assert.equal(values(p)[0],'—');
});

test('a personal best alone cannot reach the native display or replace a complete Today cache',async t=>{
 const best=native('scavenge','999.999').replace('My score today','Your personal best');
 const f=fixture(t,library,{loader:async opts=>{
  for(const [type,html] of [['scavenge',best],['loot_res',native('loot_res',10)],['loot_vil',native('loot_vil',2)]]){
   opts.onFirstPage({type,document:new f.w.DOMParser().parseFromString(html,'text/html')});
  }
  throw Error('Stop after the three first pages');
 }});
 f.w.document.getElementById('content_value').innerHTML=best;
 const p=f.mount();
 assert.deepEqual(values(p),['—','—','—','—']);
 await act(p,'refresh-today').onclick();
 const key='sg-combined-records:today:v1:en1:42',saved=f.w.localStorage.getItem(key);
 assert.ok(saved);
 for(let i=0;i<100&&act(p,'load').disabled;i++)await tick();
 await act(p,'load').onclick();
 assert.match(status(p),/Cached.*own current-day score/i);
 assert.deepEqual(values(p),['150','110','0','40']);
 assert.equal(f.w.localStorage.getItem(key),saved);
});

test('relaunching the same page preserves the original time of an unchanged native score',t=>{
 const f=fixture(t,library);
 let p=f.mount();
 assert.match(status(p),/On page.*09:17:00/);
 f.close();
 f.w.document.getElementById('serverTime').textContent='10:32:45';
 p=f.mount(development);
 assert.deepEqual(values(p),['—','—','—','5']);
 assert.match(status(p),/On page.*09:17:00/);
 assert.equal(f.w.localStorage.length,0);
 assert.deepEqual(f.calls,[]);
 const next=fixture(t,development);
 next.w.document.getElementById('serverTime').textContent='10:32:45';
 assert.match(status(next.mount()),/On page.*10:32:45/,'a different document gets a new observation');
});

test('a selector change and relaunch cannot turn an old resource score into a village count',async t=>{
 const f=fixture(t,development);
 assert.deepEqual(values(f.mount()),['—','—','—','5']);
 f.close();
 const select=f.w.document.querySelector('#content_value > select');
 select.add(new f.w.Option('Villages','loot_vil'));select.value='loot_vil';
 f.w.document.getElementById('serverTime').textContent='10:32:45';
 const p=f.mount(library);
 assert.deepEqual(values(p),['—','—','—','—']);
 const label=f.w.document.querySelector('#content_value > p b');
 label.textContent='5';await tick();
 assert.deepEqual(values(p),['—','—','—','—']);
 label.textContent='12';await tick();
 assert.deepEqual(values(p),['—','—','12','—']);
 assert.match(status(p),/On page.*10:32:45/);
 assert.equal(f.w.localStorage.length,0);
 assert.deepEqual(f.calls,[]);
});

test('a placeholder on relaunch cannot replay an unchanged native score over a saved row',async t=>{
 const f=fixture(t,development);
 await act(f.mount(),'refresh-today').onclick();
 f.close();
 const label=f.w.document.querySelector('#content_value > p b');
 label.textContent='...';
 const p=f.mount(library);
 label.textContent='5';await tick();
 assert.deepEqual(values(p),['150','110','0','40']);
 label.textContent='50';await tick();
 assert.deepEqual(values(p),['160','110','0','50']);
 assert.deepEqual(f.calls,['today']);
});

for(const [name,source] of [['development',development],['Library',library]]){
 const yesterday={...scores,time:'23:59:37',loot:400000,scavenge:300000,villages:99,total:700000};
 const today={date:'2026-12-16',time:'00:00:02',loot:12,scavenge:5,villages:1,total:17};
 const projection=p=>p.querySelector('[data-role=today-projection]').textContent;

 for(const [mode,firstNew,expectedRequests,newPage] of [
  ['Refresh today','loot_res',['scavenge','loot_res','loot_vil']],
  ['Full','loot_res',[]],
  ['Full without Villages','loot_vil',['loot_vil']],
  ['Full without Villages with split resources','loot_res',[]],
  ['Refresh today with a current cache','loot_res',['scavenge','loot_res','loot_vil'],true]
 ]){
  test(name+' handles mixed server days during '+mode,async t=>{
   const types=['scavenge','loot_res','loot_vil'],requests=[];
   const page=type=>{
    const old=types.indexOf(type)<types.indexOf(firstNew);
    return native(type,old?300000:0).replace('15/12',old?'15/12':'16/12')
     .replace('09:17:00',old?'23:59:59':'00:00:00');
   };
   const f=fixture(t,source,{
    loader:async({includeVillages,onFirstPage})=>{
     for(const type of types.slice(0,includeVillages?3:2)){
      onFirstPage({type,document:new f.w.DOMParser().parseFromString(page(type),'text/html')});
     }
     return [];
    },
    todayLoader:options=>{
     let now=0;
     return source.loadPersonalToday({...options,clock:()=>now,wait:async ms=>{now+=ms;},fetch:async url=>{
      const type=new URL(url).searchParams.get('type');
      requests.push(type);
      return {ok:true,url,text:async()=>page(type)};
     }});
    }
   });
   const {document,localStorage}=f.w;
   const key='sg-combined-records:today:v1:en1:42',cached=newPage?today:yesterday;
   const saved=JSON.stringify({...cached,readAt:Date.now()});
   localStorage.setItem(key,saved);
   document.getElementById('serverDate').textContent=newPage?'16/12/2026':'15/12/2026';
   document.getElementById('serverTime').textContent=cached.time;
   const p=f.mount();
   assert.equal(values(p)[0],cached.total.toLocaleString());
   if(!newPage)assert.match(projection(p),/≈/);
   if(mode.includes('without Villages'))p.querySelector('[data-field=include-villages]').click();
   const action=act(p,mode.startsWith('Full')?'load':'refresh-today');
   for(let i=0;i<100&&action.disabled;i++)await tick();
   await action.onclick();
   assert.deepEqual(requests,expectedRequests);
   assert.equal(localStorage.getItem(key),saved,'mixed readings must not replace the complete cache');
   const expected=newPage?['17','12','1','5']:['—','—','—','—'];
   assert.deepEqual(values(p),expected);
   assert.doesNotMatch(projection(p),/≈/);
   f.close();
   assert.deepEqual(values(f.mount()),expected,'relaunch on the same document');
  });
 }

 test(name+' hides yesterday’s values and estimate when Refresh today crosses midnight before the page clock',async t=>{
  const options={result:yesterday},f=fixture(t,source,options),doc=f.w.document;
  doc.getElementById('serverTime').textContent=yesterday.time;
  const p=f.mount();
  await act(p,'refresh-today').onclick();
  assert.equal(values(p)[0],yesterday.total.toLocaleString());
  assert.match(projection(p),/≈/);

  options.result=today;
  await act(p,'refresh-today').onclick();
  assert.deepEqual(values(p),['—','—','—','—']);
  assert.doesNotMatch(projection(p),/≈/);
  doc.getElementById('serverTime').textContent='23:59:58';
  doc.querySelector('#content_value > p b').textContent='300001';
  await tick();
  assert.deepEqual(values(p),['—','—','—','—'],'a stale native update cannot revive yesterday');

  doc.getElementById('serverDate').textContent='16/12/2026';
  doc.getElementById('serverTime').textContent=today.time;
  f.w.dispatchEvent(new f.w.Event('focus'));
  await tick();
  await act(p,'refresh-today').onclick();
  assert.deepEqual(values(p),['17','12','1','5']);
  assert.doesNotMatch(projection(p),/≈/,'no estimate before 01:00');
  assert.deepEqual(f.calls,['today','today','today']);
 });

 test(name+' keeps a newer cache when Refresh today crosses midnight with a delayed old response',async t=>{
  let resolve;
  const f=fixture(t,source,{result:new Promise(done=>{resolve=done;})}),doc=f.w.document;
  doc.getElementById('serverTime').textContent=yesterday.time;
  const p=f.mount(),{loading}=await pendingToday(f,p);
  doc.getElementById('serverDate').textContent='16/12/2026';
  doc.getElementById('serverTime').textContent=today.time;
  const key='sg-combined-records:today:v1:en1:42',saved=JSON.stringify({...today,readAt:Date.now()});
  f.w.localStorage.setItem(key,saved);
  resolve(yesterday);
  await loading;
  assert.deepEqual(values(p),['17','12','1','5']);
  assert.doesNotMatch(projection(p),/≈/);
  assert.equal(f.w.localStorage.getItem(key),saved);
 });
}

test('reopening a stale document after midnight cannot give its old native score a new day',async t=>{
 const f=fixture(t,development);
 let p=f.mount();
 await act(p,'refresh-today').onclick();
 f.w.document.getElementById('serverDate').textContent='16/12/2026';
 f.w.document.getElementById('serverTime').textContent='00:00:02';
 f.w.dispatchEvent(new f.w.Event('focus'));
 for(let i=0;i<100&&values(p)[0]!=='—';i++)await tick();
 assert.equal(values(p)[0],'—');f.close();
 // Independently evaluated editions share only the day marker on this document.
 p=f.mount(library);
 assert.deepEqual(values(p),['—','—','—','—']);
 assert.deepEqual(f.calls,['today']);
});

test('a valid server date guards the original page even before the native clock is ready',t=>{
 for(const midnight of [false,true]){
  const f=fixture(t,development);
  const clock=f.w.document.getElementById('serverTime');
  clock.textContent='...';
  assert.deepEqual(values(f.mount()),['—','—','—','—']);f.close();
  if(midnight)f.w.document.getElementById('serverDate').textContent='16/12/2026';
  clock.textContent=midnight?'00:00:01':'09:17:02';
  assert.deepEqual(values(f.mount(library)),['—','—','—',midnight?'—':'5']);
  assert.deepEqual(f.calls,[]);
  assert.equal(f.w.localStorage.length,0);
 }
});

test('a late response does not replace a newer same-day or next-day reading saved by another tab',async t=>{
 for(const [date,time] of [['2026-12-15','09:10:00'],['2026-12-16','00:00:01']]){
  let resolve;
  const options={result:new Promise(done=>{resolve=done;})};
  const f=fixture(t,library,options),p=f.mount();
  const loading=act(p,'refresh-today').onclick();
  const key='sg-combined-records:today:v1:en1:42';
  const other=JSON.stringify({date,time,scavenge:50,loot:110,villages:0,readAt:Date.now()});
  f.w.localStorage.setItem(key,other);
  resolve(scores);await loading;
  assert.equal(f.w.localStorage.getItem(key),other);
  if(date===scores.date){
   assert.deepEqual(values(p),['160','110','0','50']);
   assert.match(status(p),/Cached/);
   assert.match(details(p),/Cached.*09:10:00/);
  }else assert.deepEqual(values(p),['—','—','—','—']);
 }
});

test('a late response cannot publish under a changed player or sitter context',async t=>{
 for(const change of [f=>{f.w.game_data.player.id=43;},f=>{f.w.history.replaceState({},'',base+'&t=89');}]){
  let resolve;
  const options={result:new Promise(done=>{resolve=done;})};
  const f=fixture(t,development,options),p=f.mount();
  const loading=act(p,'refresh-today').onclick();
  change(f);resolve(scores);await loading;
  assert.deepEqual(values(p),['—','—','—','—']);
  assert.equal(f.w.localStorage.length,0);
 }
});

function timedReading(scavenge,scavengeTime,lootTime,villagesTime){
 const initialValues=new Map([
  ['scavenge',scavenge,scavengeTime],['loot_res',110,lootTime],['loot_vil',0,villagesTime]
 ].map(([type,value,time])=>[type,{type,value,time,date:scores.date}]));
 return library.loadPersonalToday({url:base,initialValues,fetch:()=>{throw Error('Unexpected request');}});
}

test('same-day updates compare the relevant personal timestamp during collection and after reopening',async t=>{
 const reading=await timedReading(40,'09:17:01','09:17:02','09:17:08');
 let resolve;
 const options={result:new Promise(done=>{resolve=done;})};
 const f=fixture(t,library,options);
 let p=f.mount();
 const loading=act(p,'refresh-today').onclick();
 const time=f.w.document.getElementById('serverTime'),score=f.w.document.querySelector('#content_value > p b');
 time.textContent='09:17:04';score.textContent='48';await tick();
 resolve(reading);await loading;
 assert.deepEqual(values(p),['158','110','0','48']);
 assert.match(status(p),/Saved.*page/);
 assert.match(details(p),/Server.*page.*09:17:02–09:17:08/);
 const store=f.w.localStorage,key=store.key(0),saved=store.getItem(key);
 assert.equal(JSON.parse(saved).scavenge,40,'the overlay is display-only');
 f.close();p=f.mount(development);
 assert.deepEqual(values(p),['150','110','0','40']);
 time.textContent='09:17:06';score.textContent='49';await tick();
 assert.deepEqual(values(p),['159','110','0','49']);
 assert.equal(store.getItem(key),saved);
});

test('a pending read retains the latest native change in each category for a complete row',async t=>{
 for(const outcome of ['success','failure','cancel','native only']){
  const reading=await timedReading(40,'09:17:01','09:17:02','09:17:08');
  const options={result:reading},f=fixture(t,library,options),p=f.mount();
  if(outcome==='failure'||outcome==='cancel')await act(p,'refresh-today').onclick();
  let resolve,reject;
  options.result=new Promise((yes,no)=>{resolve=yes;reject=no;});
  const {loading}=await pendingToday(f,p);
  const select=f.w.document.querySelector('#content_value > select');
  select.add(new f.w.Option('Loot','loot_res'));select.add(new f.w.Option('Villages','loot_vil'));
  for(const [type,score,second] of [['scavenge',48,4],['loot_res',120,5],['loot_vil',2,6],['scavenge',51,7]]){
   f.w.history.replaceState({},'',base+'&type='+type);
   select.value=type;
   f.w.document.getElementById('serverTime').textContent='09:17:0'+second;
   f.w.document.querySelector('#content_value > p b').textContent=String(score);
   await tick();
  }
  if(outcome==='cancel')act(p,'cancel').click();
  if(outcome==='success')resolve(reading);
  else reject(Error('Offline'));
  await loading;
  if(outcome==='native only'){
   assert.deepEqual(values(p),['—','—','—','51'],'only the most recent category is shown without a complete reading');
   assert.equal(f.w.localStorage.length,0);
   continue;
  }
  assert.deepEqual(values(p),['171','120','0','51'],'the later server village count takes precedence');
  assert.match(status(p),/page/);
  assert.match(details(p),/page.*09:17:05–09:17:08/);
  if(outcome==='cancel')assert.match(status(p),/cancelled/i);
  const saved=JSON.parse(f.w.localStorage.getItem('sg-combined-records:today:v1:en1:42'));
  assert.deepEqual([saved.scavenge,saved.loot,saved.villages],[40,110,0]);
 }
});

test('one delayed category cannot roll back a newer saved category in another tab',async t=>{
 let finish;
 const options={result:new Promise(done=>{finish=done;})};
 const f=fixture(t,development,options),p=f.mount();
 const loading=act(p,'refresh-today').onclick();
 const other=fixture(t,library,{result:await timedReading(62,'09:17:03','09:17:04','09:17:05')});
 await act(other.mount(),'refresh-today').onclick();
 const store=other.w.localStorage,key=store.key(0),saved=store.getItem(key);
 f.w.localStorage.setItem(key,saved);
 finish(await timedReading(40,'09:17:01','09:17:06','09:17:08'));
 await loading;
 assert.deepEqual(values(p),['172','110','0','62']);
 assert.match(status(p),/Cached/);
 assert.match(details(p),/Cached.*09:17:03–09:17:05/);
 assert.equal(f.w.localStorage.getItem(key),saved);
});

test('an overlapping refresh cannot replace a conflicting same-second reading saved by another tab',async t=>{
 const now=Date.now();t.mock.method(Date,'now',()=>now);
 for(const seeded of [false,true]){
  const options={result:await timedReading(38,'09:17:01','09:17:01','09:17:01')};
  const f=fixture(t,development,options),other=fixture(t,library,{result:await timedReading(51,'09:17:02','09:17:02','09:17:02')});
  Object.defineProperty(other.w,'localStorage',{value:f.w.localStorage});
  const p=f.mount();
  if(seeded)await act(p,'refresh-today').onclick();
  let finish;
  options.result=new Promise(resolve=>{finish=resolve;});
  const loading=act(p,'refresh-today').onclick();
  await act(other.mount(),'refresh-today').onclick();
  const key='sg-combined-records:today:v1:en1:42',saved=f.w.localStorage.getItem(key);
  assert.equal(JSON.parse(saved).scavenge,51);
  finish(await timedReading(40,'09:17:02','09:17:02','09:17:04'));await loading;
  assert.equal(f.w.localStorage.getItem(key),saved);
  assert.deepEqual(values(p),['161','110','0','51']);
  assert.match(status(p),/Cached.*already saved/);
  options.result=await timedReading(52,'09:17:03','09:17:04','09:17:05');
  await act(p,'refresh-today').onclick();
  assert.equal(JSON.parse(f.w.localStorage.getItem(key)).scavenge,52);
 }
});

test('a native score tied with a complete category time cannot overwrite its value',async t=>{
 let finish;
 const options={result:new Promise(resolve=>{finish=resolve;})};
 const f=fixture(t,library,options),p=f.mount();
 const loading=act(p,'refresh-today').onclick();
 const clock=f.w.document.getElementById('serverTime'),score=f.w.document.querySelector('#content_value > p b');
 clock.textContent='09:17:02';score.textContent='40';await tick();
 finish(await timedReading(51,'09:17:02','09:17:01','09:17:01'));await loading;
 assert.deepEqual(values(p),['161','110','0','51']);
 score.textContent='43';await tick();
 assert.deepEqual(values(p),['161','110','0','51']);
 clock.textContent='09:17:03';score.textContent='52';await tick();
 score.textContent='53';await tick();
 assert.deepEqual(values(p),['163','110','0','53']);
 const stored=JSON.parse(f.w.localStorage.getItem('sg-combined-records:today:v1:en1:42'));
 assert.equal(stored.scavenge,51);
});

test('legacy personal ranges remain usable while inconsistent category times fail closed',async t=>{
 const f=fixture(t,library),key='sg-combined-records:today:v1:en1:42';
 const legacy={...scores,readAt:Date.now()};
 f.w.localStorage.setItem(key,JSON.stringify(legacy));
 assert.deepEqual(values(f.mount()),['150','110','0','40']);f.close();
 for(const serverTimes of [null,{}, {scavenge:'09:05:00',loot:'09:05:03',villages:'25:00:00'},
  {scavenge:'09:05:00',loot:'09:05:03',villages:'09:10:00'}]){
  f.w.localStorage.setItem(key,JSON.stringify({...legacy,serverTimes}));
  assert.equal(values(f.mount())[0],'—');f.close();
 }
});

test('cancel and failure retain the last same-day native score without saving it',async t=>{
 for(const cancel of [true,false]){
  let reject;
  const options={result:new Promise((_,no)=>{reject=no;})};
  const f=fixture(t,library,options),p=f.mount();
  const {loading}=await pendingToday(f,p);
  f.w.document.getElementById('serverTime').textContent='10:00:00';
  if(cancel)act(p,'cancel').click();
  reject(Error('Offline'));await loading;
  assert.deepEqual(values(p),['—','—','—','5']);
  assert.match(status(p),/On page.*09:17:00/);
  assert.match(status(p),cancel?/cancelled/:/Offline/);
  assert.equal(f.w.localStorage.length,0);
 }
});

test('a failed personal reread preserves a newer native score over the same saved row',async t=>{
 let now=Date.now();t.mock.method(Date,'now',()=>now);
 for(const reopen of [false,true]){
  const result=await timedReading(1300,'09:17:03','09:17:03','09:17:03');
  result.loot=10;result.total=1310;
  const options={result},f=fixture(t,library,options);
  let p=f.mount();
  await act(p,'refresh-today').onclick();
  const store=f.w.localStorage,key=store.key(0),saved=store.getItem(key);
  if(reopen){f.close();p=f.mount(development);}
  f.w.document.getElementById('serverTime').textContent='09:17:10';
  f.w.document.querySelector('#content_value > p b').textContent='1500';await tick();
  const expected=[(1510).toLocaleString(),'10','0',(1500).toLocaleString()];
  assert.deepEqual(values(p),expected);
  options.fail=true;now+=12*60000;
  await act(p,'refresh-today').onclick();
  assert.deepEqual(values(p),expected);
  assert.match(status(p),/page.*Offline/);
  assert.match(details(p),/page.*09:17:03–09:17:10/);
  assert.match(p.querySelector('[data-role=personal-today] [data-age]').textContent,/ 12m ago$/);
  assert.equal(store.getItem(key),saved,'native observations stay out of storage');
 }
});

test('a failed personal reread compares earlier native changes with each newly saved category',async t=>{
 const options={result:await timedReading(40,'09:17:01','09:17:02','09:17:03')};
 const f=fixture(t,library,options),p=f.mount();
 await act(p,'refresh-today').onclick();
 const select=f.w.document.querySelector('#content_value > select');
 select.add(new f.w.Option('Loot','loot_res'));
 for(const [type,score,time] of [['scavenge','51','09:17:05'],['loot_res','120','09:17:06']]){
  f.w.history.replaceState({},'',base+'&type='+type);
  select.value=type;
  f.w.document.getElementById('serverTime').textContent=time;
  f.w.document.querySelector('#content_value > p b').textContent=score;await tick();
 }
 let reject;
 options.result=new Promise((_,no)=>{reject=no;});
 const {loading}=await pendingToday(f,p);
 const other=fixture(t,development,{result:await timedReading(52,'09:17:05','09:17:04','09:17:07')});
 const store=f.w.localStorage,key=store.key(0);
 Object.defineProperty(other.w,'localStorage',{value:store});
 await act(other.mount(),'refresh-today').onclick();
 const saved=store.getItem(key);
 reject(Error('Offline'));await loading;
 assert.deepEqual(values(p),['172','120','0','52'],'the saved score wins a tie, the later native score stays');
 assert.match(status(p),/Cached.*page.*Offline/);
 assert.match(details(p),/Cached.*page.*09:17:05–09:17:07/);
 assert.equal(store.getItem(key),saved);
});

for(const outcome of ['failure','cancel'])test('a standalone change survives '+outcome+' when another tab saved an older Today row',async t=>{
 let reject;
 const options=outcome==='cancel'?{result:new Promise((_,no)=>{reject=no;})}:{fail:true};
 const f=fixture(t,outcome==='cancel'?library:development,options);
 const other=fixture(t,outcome==='cancel'?development:library,{result:await timedReading(45,'09:15:00','09:15:01','09:15:02')});
 const store=f.w.localStorage;
 Object.defineProperty(other.w,'localStorage',{value:store});
 other.w.indexedDB=f.w.indexedDB;
 const time=f.w.document.getElementById('serverTime');
 time.textContent='09:14:00';
 const p=f.mount();
 await act(other.mount(),'refresh-today').onclick();
 const key=store.key(0),saved=store.getItem(key);
 time.textContent='09:17:00';
 f.w.document.querySelector('#content_value > p b').textContent='80';await tick();
 assert.deepEqual(values(p),['—','—','—','80']);
 const {loading}=await pendingToday(f,p);
 if(reject){act(p,'cancel').click();reject(Error('Cancelled'));}
 await loading;
 assert.deepEqual(values(p),['190','110','0','80']);
 assert.match(status(p),/Cached.*page/);
 assert.match(details(p),/Cached.*page.*09:15:01–09:17:00/);
 assert.match(status(p),reject?/cancelled/i:/Offline/);
 assert.equal(store.getItem(key),saved);
 act(p,'daily-history').click();
 const logged=()=>p.querySelector('[data-role=daily-log] tbody tr');
 for(let i=0;i<80&&!logged();i++)await tick();
 assert.equal(logged().cells[2].textContent,'155','history keeps the complete reading');
 f.close();
 assert.deepEqual(values(f.mount()),['155','110','0','45'],'the standalone change is display-only');
});

test('standalone initial and replayed scores, ties and older changes cannot override another tab’s Today row',async t=>{
 for(const scenario of ['initial','replayed','tie','newer']){
  const f=fixture(t,library,{fail:true});
  const stamp=scenario==='newer'?'09:18:00':scenario==='tie'?'09:17:00':'09:15:00';
  const other=fixture(t,development,{result:await timedReading(45,stamp,stamp,stamp)});
  Object.defineProperty(other.w,'localStorage',{value:f.w.localStorage});
  const score=f.w.document.querySelector('#content_value > p b');
  if(scenario==='initial')score.textContent='80';
  let p=f.mount();
  if(scenario!=='initial'){score.textContent='80';await tick();}
  if(scenario==='replayed'){f.close();p=f.mount();}
  assert.deepEqual(values(p),['—','—','—','80']);
  await act(other.mount(),'refresh-today').onclick();
  await act(p,'refresh-today').onclick();
  assert.deepEqual(values(p),['155','110','0','45'],scenario);
  assert.doesNotMatch(status(p),/\+ page/);
 }
});

test('a failed personal reread keeps an unsaved complete reading with its original age',async t=>{
 let now=Date.now();t.mock.method(Date,'now',()=>now);
 const options={},f=fixture(t,development,options);
 Object.defineProperty(f.w,'localStorage',{get(){throw Error('Storage disabled');}});
 const p=f.mount();
 await act(p,'refresh-today').onclick();
 options.fail=true;now+=12*60000;
 await act(p,'refresh-today').onclick();
 assert.deepEqual(values(p),['150','110','0','40']);
 assert.match(status(p),/Server 12m ago.*Not saved.*Offline/);
 assert.match(details(p),/09:05:00–09:05:04/);
 assert.match(p.querySelector('[data-role=personal-today] [data-age]').textContent,/ 12m ago$/);
});

test('a cancelled read cannot bring back a native reading from another server day',async t=>{
 let reject;
 const f=fixture(t,library,{result:new Promise((_,no)=>{reject=no;})}),p=f.mount();
 const {loading}=await pendingToday(f,p);
 f.w.document.getElementById('serverDate').textContent='16/12/2026';
 act(p,'cancel').click();reject(Error('Cancelled'));await loading;
 assert.deepEqual(values(p),['—','—','—','—']);
});

test('a changed native category replaces a standalone score without inventing a full reading',async t=>{
 const f=fixture(t,library),p=f.mount();
 const select=f.w.document.querySelector('#content_value > select');
 select.add(new f.w.Option('Villages','loot_vil'));select.value='loot_vil';
 f.w.history.replaceState({},'',base+'&type=loot_vil');
 f.w.document.querySelector('#content_value > p').outerHTML='<p>My score today: <b>12</b></p>';
 await tick();
 assert.deepEqual(values(p),['—','—','12','—']);
 assert.equal(f.w.localStorage.length,0);
 assert.deepEqual(f.calls,[]);
});

test('a rejected abort after Cancel does not clear a newer queued native score',async t=>{
 let reject;
 const options={result:new Promise((_,no)=>{reject=no;})};
 const f=fixture(t,library,options),p=f.mount();
 const {loading}=await pendingToday(f,p);
 f.w.document.querySelector('#content_value > p b').textContent='43';await tick();
 act(p,'cancel').click();
 assert.equal(values(p)[3],'43');
 reject(Error('Aborted'));await loading;
 assert.equal(values(p)[3],'43');
 assert.match(status(p),/cancelled/i);
 assert.equal(f.w.localStorage.length,0);
});

test('an idle account change clears the visible personal row and prevents requests until reload',async t=>{
 for(const change of [f=>{f.w.game_data.player={id:43,name:'Other'};},f=>{f.w.history.replaceState({},'',base+'&t=89');}]){
  const f=fixture(t,development),p=f.mount();
  await act(p,'refresh-today').onclick();
  assert.deepEqual(values(p),['150','110','0','40']);
  change(f);f.w.dispatchEvent(new f.w.Event('focus'));
  for(let i=0;i<100&&!act(p,'refresh-today').disabled;i++)await tick();
  assert.deepEqual(values(p),['—','—','—','—']);
  assert.equal(p.querySelector('[data-role=personal-today] a'),null);
  assert.match(status(p),/context changed/i);
  assert.equal(act(p,'refresh-today').disabled,true);
  await act(p,'refresh-today').onclick();
  assert.deepEqual(f.calls,['today']);
 }
});

test('switching account or sitter between launches cannot relabel a previous native score',async t=>{
 for(const change of [f=>{f.w.game_data.player.id=43;},f=>{f.w.history.replaceState({},'',base+'&t=89');}]){
  const f=fixture(t,library);
  assert.equal(values(f.mount())[3],'5');
  f.close();change(f);
  const p=f.mount(development);
  assert.deepEqual(values(p),['—','—','—','—']);
  f.w.document.querySelector('#content_value > p b').textContent='9';await tick();
  assert.deepEqual(values(p),['—','—','—','9']);
  assert.deepEqual(f.calls,[]);
  assert.equal(f.w.localStorage.length,0);
 }
});

test('opening on a placeholder records its account before the first score arrives',async t=>{
 for(const change of [f=>{f.w.game_data.player={id:43,name:'Other'};},f=>{f.w.history.replaceState({},'',base+'&t=89');}]){
  const f=fixture(t,development),label=f.w.document.querySelector('#content_value > p b');
  label.textContent='…';
  assert.deepEqual(values(f.mount()),['—','—','—','—']);
  f.close();
  label.textContent='86';
  change(f);
  const p=f.mount(library);
  assert.deepEqual(values(p),['—','—','—','—'],'the previous account’s late score cannot be replayed');
  label.textContent='86';await tick();
  assert.deepEqual(values(p),['—','—','—','—']);
  label.textContent='9';await tick();
  assert.deepEqual(values(p),['—','—','—','9']);
  assert.equal(f.w.localStorage.length,0);
  assert.deepEqual(f.calls,[]);
 }
});

test('a rejected native score cannot be replayed under the original identity on relaunch',async t=>{
 for(const change of [id=>({player:id,url:base}),id=>({player:42,url:id===42?base:base+'&t=89'})]){
  const f=fixture(t,development),first=f.mount();
  const switchTo=id=>{
   const next=change(id);
   f.w.game_data.player={id:next.player,name:'Player '+next.player};
   f.w.history.replaceState({},'',next.url);
  };
  const label=f.w.document.querySelector('#content_value > p b');
  switchTo(43);label.textContent='86';await tick();
  assert.match(status(first),/context changed/i);
  f.close();switchTo(42);
  const p=f.mount(library);
  assert.deepEqual(values(p),['—','—','—','—']);
  label.textContent='86';await tick();
  assert.deepEqual(values(p),['—','—','—','—']);
  label.textContent='9';await tick();
  assert.deepEqual(values(p),['—','—','—','9']);
  assert.equal(f.w.localStorage.length,0);
  assert.deepEqual(f.calls,[]);
 }
});

test('resource-only loads skip the extra personal village read after an identity change',async t=>{
 for(const switchAfterPages of [false,true]){
  let loaded=false;
  const f=fixture(t,library,{loader:async opts=>{
   loaded=true;
   if(!switchAfterPages)f.w.game_data.player.id=43;
   for(const [type,score] of [['scavenge',21],['loot_res',11]]){
    const doc=new JSDOM(native(type,score));
    opts.onFirstPage({type,document:doc.window.document});doc.window.close();
   }
   if(switchAfterPages)f.w.game_data.player.id=43;
   return [];
  }}),p=f.mount();
  p.querySelector('[data-field=include-villages]').checked=false;
  for(let i=0;i<100&&act(p,'load').disabled;i++)await tick();
  await act(p,'load').onclick();
  assert.equal(loaded,true);
  assert.equal(f.calls.includes('today'),false);
  assert.deepEqual(values(p),['—','—','—','—']);
  assert.match(status(p),/context changed/i);
  assert.equal(f.w.localStorage.getItem('sg-combined-records:today:v1:en1:42'),null);
 }
});

test('only newer same-day native changes during Refresh today overlay the complete result',async t=>{
 for(const outcome of ['success','failure','no cache','older','midnight']){
  const options={},f=fixture(t,library,options),p=f.mount();
  if(outcome==='failure')await act(p,'refresh-today').onclick();
  let resolve,reject;
  options.result=new Promise((yes,no)=>{resolve=yes;reject=no;});
  const {loading}=await pendingToday(f,p);
  f.w.document.getElementById('serverTime').textContent='09:17:02';
  f.w.document.querySelector('#content_value > p b').textContent='48';
  await tick();
  f.w.document.querySelector('#content_value > p b').textContent='51';
  await tick();
  if(outcome==='midnight')f.w.document.getElementById('serverDate').textContent='16/12/2026';
  if(outcome==='failure'||outcome==='no cache')reject(Error('Offline'));
  else resolve(outcome==='older'?{...scores,time:'09:17:03'}:scores);
  await loading;
  if(outcome==='midnight'||outcome==='no cache'){
   assert.deepEqual(values(p),['—','—','—',outcome==='midnight'?'—':'51']);
   assert.equal(f.w.localStorage.length,0);
   continue;
  }
  assert.deepEqual(values(p),outcome==='older'?['150','110','0','40']:['161','110','0','51']);
  if(outcome==='failure')assert.match(status(p),/Cached.*page.*Offline/);
  const store=f.w.localStorage;
  assert.equal(JSON.parse(store.getItem(store.key(0))).scavenge,40,'the overlay never enters persistent storage');
 }
});
