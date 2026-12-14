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
const values=p=>Array.from(p.querySelectorAll('[data-role=personal-today] tbody td')).slice(1).map(cell=>cell.firstChild.textContent);
const native=(type='scavenge',value=5)=>'<select><option selected value="'+type+'"></option></select><p>My score today: <b>'+value+'</b></p>'+
 '<table id="in_a_day_ranking_table"><tr>'+'<th>x</th>'.repeat(5)+'</tr></table><span id="serverDate">15/12/2026</span><span id="serverTime">09:17:00</span>';
function fixture(t,source,options={}){
 const dom=new JSDOM('<div id="content_value">'+native()+'</div>',{url:base});
 const w=dom.window,calls=[];
 w.indexedDB=new IDBFactory();
 w.game_data={world:'en1',player:{id:42,name:'Personal name'}};
 w.fetch=async()=>{calls.push('network');throw Error('Network forbidden');};
 const cache={read:async()=>null,write:async()=>{throw Error('Unexpected public save');}};
 function mount(){
  source.mount(w,cache,options.loader||(()=>{throw Error('Unexpected load');}),async()=>{
   calls.push('today');
   if(options.fail)throw Error('Offline');
   return options.result||scores;
  });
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
  assert.match(status(p),/Server/);
  f.close();
  assert.equal(f.w.localStorage.length,1);
  const key=f.w.localStorage.key(0),saved=f.w.localStorage.getItem(key);
  assert.doesNotMatch(key+saved,/Personal name|village=|game\.php|screen=|href/);
  now+=12*60000;
  f.w.history.replaceState({},'',base.replace('88','99'));
  p=f.mount();await tick();
  assert.deepEqual(values(p),expected,'the ticking clock does not freshen old page markup');
  assert.match(status(p),/Cached.*09:05:00–09:05:04/);
  assert.equal(p.querySelector('[data-role=personal-today] [data-age]').textContent,'12m');
  assert.deepEqual(f.calls,['today']);
  assert.equal(p.querySelectorAll('[data-role=signature]').length,1);
  assert.equal(p.querySelector('[data-role=signature]').textContent,'Made by Simple Geb');
  f.w.document.querySelector('#content_value > p b').textContent='48';await tick();
  assert.deepEqual(values(p),['158','110','0','48']);
  assert.match(status(p),/Cached.*page/);
  assert.equal(f.w.localStorage.getItem(key),saved,'partial readings never replace the complete row');
  options.fail=true;
  await act(p,'refresh-today').onclick();
  assert.deepEqual(values(p),expected);
  assert.match(status(p),/Cached.*Offline/);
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
