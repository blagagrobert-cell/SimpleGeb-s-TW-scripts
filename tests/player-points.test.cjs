'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const url='https://world.invalid/map/player.txt';
const data='12,Blue%2C+Bird,123,7,45678,2\r\n9,Blue%2C+Bird,0,0,0,99\r\n';
const response=(body=data,overrides={})=>({url,ok:true,status:200,headers:new Headers(),text:async()=>body,...overrides});

test('player export joins by string ID, preserves zero and leaves absent players unknown',()=>{
 const points=library.parsePlayerPoints(data);
 assert.deepEqual([...points],[['12',45678],['9',0]]);
 assert.equal(points.get('13'),undefined);
 assert.equal(library.parsePlayerPoints('9007199254740993,Player,0,1,7,1').get('9007199254740993'),7);
});

test('a malformed or duplicate row rejects the entire player export',()=>{
 for(const bad of [
  '',null,'<html>Login</html>',data+'\n',data+'12,Other,0,2,98,1',
  '0,Player,0,1,10,1','1,,0,1,10,1','2,Name,0,1,10','2,Name,0,1,10,1,2',
  '2,Name,wrong,1,10,1','2,Name,0,-1,10,1','2,Name,0,1,10,-1',
  '2,Name,0,1,1.5,1','2,Name,0,1,-1,1','2,Name,0,1,,1','2,Name,0,1,9007199254740992,1',
  data+'2,Name,0,1,100,'
 ])assert.throws(()=>library.parsePlayerPoints(bad),/player/i);
});

for(const [edition,api] of Object.entries({development,library})){
 test(edition+' loads all player points in one request without village or account parameters',async()=>{
  let calls=0;
  const points=await api.loadPlayerPoints({url,fetch:async(target,options)=>{
   calls++;assert.equal(target,url);
   assert.equal(options.credentials,'same-origin');assert.equal(options.cache,'no-store');assert.equal(options.redirect,'error');
   return response();
  }});
  assert.equal(calls,1);assert.deepEqual([...points],[['12',45678],['9',0]]);
 });
}

test('invalid player export URLs and cancelled jobs make no requests',async()=>{
 let calls=0;
 const fetch=async()=>{calls++;return response();};
 for(const target of [url+'?village=1',url.replace('player','village'),url.replace('player.txt','../game.php')]){
  await assert.rejects(library.loadPlayerPoints({url:target,fetch}));
 }
 await assert.rejects(library.loadPlayerPoints({url,fetch,signal:AbortSignal.abort()}));
 assert.equal(calls,0);
});

test('partial, redirected or unavailable exports never produce an empty points map',async()=>{
 for(const reply of [response(data,{status:206}),response(data,{url:'https://other.invalid/map/player.txt'}),response(data,{ok:false,status:503}),response('')]){
  let calls=0;
  await assert.rejects(library.loadPlayerPoints({url,fetch:async()=>{calls++;return reply;}}));
  assert.equal(calls,1);
 }
});

const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const base='https://world.invalid/game.php?village=88&t=22&screen=ranking&mode=in_a_day';
const scoreURLs=['player','kill_att','kill_def','kill_sup','kill_all'].map(file=>'https://world.invalid/map/'+file+'.txt');
const scoresResponse=target=>target===url?response():response('1,12,4',{url:target});
const records=()=>development.combine(['9','13','12'].map((id,i)=>({
 id,name:'Player '+id,href:development.gameURL(base,{screen:'info_player',id}),score:100-i,date:'today'
})),[]);
const tick=()=>new Promise(resolve=>setImmediate(resolve));

async function panelFixture(fetch,cache){
 const dom=new JSDOM('<div id="content_value"></div>',{url:base});
 const w=dom.window;
 w.indexedDB=new IDBFactory();w.confirm=()=>true;
 w.fetch=fetch;
 cache??=development.createRankingCache(w);
 development.mount(w,cache,async()=>records(),undefined,null,{
  loader:async()=>({continents:[],players:{}}),cache:{read:async()=>null,write:async()=>{}}
 });
 const panel=w.document.querySelector('section');
 const load=panel.querySelector('[data-action="load"]');
 for(let i=0;i<100&&load.disabled;i++)await tick();
 assert.equal(load.disabled,false,'IndexedDB confirms the first collection is available');
 return {w,panel,cache,action:name=>panel.querySelector('[data-action="'+name+'"]')};
}

test('points are joined once by ID, saved with their ranking and excluded from rank and tribe view',async()=>{
 const urls=[];
 const {w,panel,cache,action}=await panelFixture(async target=>{urls.push(target);return scoresResponse(target);});
 try{
  await action('load').onclick();
  assert.deepEqual(urls,scoreURLs);
  const headers=()=>[...panel.querySelectorAll('thead th')].map(cell=>cell.textContent);
  assert.deepEqual(headers().slice(0,4),['Rank','Points','Player','Tribe']);
  assert.deepEqual([...panel.querySelectorAll('tbody tr')].map(tr=>[...tr.cells].slice(0,3).map(c=>c.textContent)),[
   ['1','0','Player 9'],['2','—','Player 13'],['3',(45678).toLocaleString(),'Player 12']
  ]);
  assert.deepEqual((await cache.read(base)).rows.map(r=>[r.points,r.total]),[[0,100],[null,99],[45678,98]]);
  const view=panel.querySelector('[data-field="view"]');
  view.value='tribes';view.dispatchEvent(new w.Event('change'));
  assert.deepEqual(headers().slice(0,3),['Rank','Tribe','Combined total']);
  assert.deepEqual(urls,scoreURLs);
 }finally{w.close();}
});

test('a failed optional export leaves usable records without stale points, including on an older snapshot',async()=>{
 const urls=[];
 const {w,panel,cache,action}=await panelFixture(async target=>{
  urls.push(target);
  return target===url?response('',{status:503,ok:false}):scoresResponse(target);
 });
 try{
  const old=records();old[0].points=99;
  await cache.write(base,old,Date.now()-4000000,{complete:true});
  await action('refresh').onclick();
  const saved=await cache.read(base);
  assert.deepEqual(urls,scoreURLs);
  assert.equal(saved.rows.find(r=>r.id==='12').oda,4);
  assert.equal(saved.previous.rows[0].points,99);
  assert.equal(saved.previous.rows[1].points,null);
  assert.ok(saved.rows.every(r=>r.points===null));
  assert.equal(panel.querySelector('[data-role="player-points"]').textContent,'—');
  assert.match(panel.querySelector('[role="status"]').textContent,/Complete.*Player points unavailable\./);
 }finally{w.close();}
});

test('cancellation while reading the points body keeps the last snapshot',async()=>{
 let started,writes=0;
 const reading=new Promise(resolve=>{started=resolve;});
 const {w,panel,action}=await panelFixture(async()=>response('',{text:()=>{started();return new Promise(()=>{});}}),
  {read:async()=>({rows:records(),loadedAt:Date.now()}),write:async()=>{writes++;}});
 try{
  await tick();
  const loading=action('refresh').onclick();
  await reading;
  action('cancel').click();
  await loading;
  assert.equal(writes,0);
  assert.match(panel.querySelector('[role="status"]').textContent,/Cancelled.*Previous complete/);
 }finally{w.close();}
});
