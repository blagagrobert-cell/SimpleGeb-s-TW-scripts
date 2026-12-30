'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {IDBFactory}=require('fake-indexeddb');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const base='https://synthetic-world.invalid/game.php?village=88&t=42&screen=ranking';
const world=new URL(base).origin,other=base.replace('synthetic-world','other-world');
const env=()=>({indexedDB:new IDBFactory(),setTimeout,clearTimeout});
const player={id:'5',name:'Player',scavenge:31,loot:10,villages:1,total:41,
 scavengeDate:'yesterday',lootDate:'today',villagesDate:'today'};
function sample(loadedAt,includeVillages=true){
 return {loadedAt,complete:false,includeVillages,loadedPages:119,totalPages:null,
  completedSources:{scavenge:false,loot_res:false,loot_vil:false},
  gaps:[{type:'scavenge',offset:1050,missing:1,rank:1075},
   {type:'loot_res',offset:1950,missing:null,rank:null,reason:'budget',skipped:true,detail:'No verification left.'}],
  rows:[{...player,href:'https://old.invalid/?token=secret',tribe:{id:'8',name:'Team',href:'private'},
   classes:['cosmetic-name-red','hidden'],rank:777,scavenge:null,scavengeDate:'—',total:10,
   villages:includeVillages?null:0,villagesDate:'—',pending:{scavenge:true,loot:false,villages:true,total:true}}]};
}
function raw(browser,operation){
 return new Promise((resolve,reject)=>{
  const request=browser.indexedDB.open('sg-combined-ranking-cache',1);
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>{
   const db=request.result,tx=db.transaction('snapshots','readwrite');
   const result=operation(tx.objectStore('snapshots'),world+'|partial');
   tx.oncomplete=()=>{db.close();resolve(result.result);};
   tx.onabort=()=>{db.close();reject(tx.error);};
  };
 });
}
for(const [name,edition] of [['Development',development],['Library',library]]){
 test(name+' restores only public partial data with unknown scores, lower bounds and current links',async()=>{
  const browser=env(),cache=edition.createRankingCache(browser),data=sample(200);
  assert.equal(await cache.writePartial(base,data),true);
  assert.equal(await cache.read(base),null);
  assert.equal(await cache.lastFullCollection(base),0);
  assert.equal((await cache.describe(base)).count,0);
  const stored=await raw(browser,(store,key)=>store.get(key));
  assert.doesNotMatch(JSON.stringify(stored),/href|village=|token|private|hidden|secret/);
  const reload=edition.createRankingCache(browser);
  assert.equal(await reload.readPartial(other),null);
  assert.equal(await reload.readPartial(base,{includeVillages:false}),null);
  const saved=await reload.readPartial(base.replace('village=88&t=42','village=9&t=7'));
  assert.equal(saved.complete,false);assert.equal(saved.loadedAt,200);
  assert.deepEqual(saved.gaps,data.gaps);assert.deepEqual(saved.completedSources,data.completedSources);
  assert.equal(saved.loadedPages,119);assert.equal(saved.totalPages,null);
  const [row]=saved.rows;
  assert.deepEqual(row.pending,data.rows[0].pending);
  assert.deepEqual([row.scavenge,row.loot,row.villages,row.total,row.rank],[null,10,null,10,1]);
  assert.deepEqual(row.classes,['cosmetic-name-red']);
  for(const [item,screen] of [[row,'info_player'],[row.tribe,'info_ally']]){
   const link=new URL(item.href);
   assert.equal(link.origin,world);
   assert.deepEqual(['screen','id','village','t'].map(key=>link.searchParams.get(key)),[screen,item.id,'9','7']);
  }
  await assert.rejects(cache.write(base,saved.rows,201,{complete:true}),/incomplete/i);
  await assert.rejects(cache.writePartial(other,saved),/invalid/i);
 });
 test(name+' newer partials survive Quick and older Full, never affect history, and expire on same-mode Full',async()=>{
  const browser=env(),cache=edition.createRankingCache(browser),tab=edition.createRankingCache(browser);
  await cache.writePartial(base,sample(200));
  await cache.writePartial(base,sample(300,false));
  await cache.write(base,[player],100,{complete:true});
  await cache.writeQuick(base,[{id:'5',points:123,oda:null,odd:null,ods:null,odTotal:null}],220,{fullLoadedAt:100});
  assert.equal(await tab.writePartial(base,sample(180)),false);
  assert.equal(await tab.writePartial(base,sample(200)),false);
  assert.equal((await tab.readPartial(base)).loadedAt,200);
  assert.equal((await cache.read(base)).quick.loadedAt,220);
  assert.equal((await cache.describe(base)).count,2);
  const finished=sample(250);
  finished.totalPages=finished.loadedPages;
  finished.completedSources.loot_res=true;
  finished.gaps.pop();
  assert.equal(await cache.writePartial(base,finished),true);
  assert.equal((await tab.readPartial(base)).totalPages,finished.loadedPages);
  await tab.write(base,[player],250,{complete:true});
  assert.equal(await cache.readPartial(base),null);
  assert.equal(await cache.writePartial(base,sample(250)),false);
  assert.equal(await raw(browser,(store,key)=>store.get(key)),undefined);
  const resources=await cache.readPartial(base,{includeVillages:false});
  assert.equal(resources.loadedAt,300);assert.equal(resources.rows[0].villages,0);
  await cache.write(base,[{...player,villages:0}],400,{complete:true,includeVillages:false});
  assert.equal(await cache.readPartial(base,{includeVillages:false}),null);
 });
 test(name+' optional storage failures cannot abort Full or resurrect a superseded partial',async()=>{
  const browser=env(),cache=edition.createRankingCache(browser),factory=browser.indexedDB;
  await cache.writePartial(base,sample(100));
  browser.indexedDB={open(...args){
   const request=factory.open(...args);
   request.addEventListener('success',()=>{
    const db=request.result,transaction=db.transaction.bind(db);
    db.transaction=(...args)=>{
     const tx=transaction(...args),store=tx.objectStore('snapshots');
     for(const method of ['put','delete']){
      const original=store[method].bind(store);
      store[method]=(...args)=>{
       if(args.at(-1)===world+'|partial')throw new Error('partial storage unavailable');
       return original(...args);
      };
     }
     return tx;
    };
   });
   return request;
  }};
  await assert.rejects(cache.writePartial(base,sample(200)),/partial storage/);
  await cache.write(base,[player],150,{complete:true});
  browser.indexedDB=factory;
  assert.equal((await raw(browser,(store,key)=>store.get(key))).loadedAt,100);
  assert.equal(await cache.readPartial(base),null);
  assert.equal((await cache.read(base)).loadedAt,150);
 });
 test(name+' rejects corrupt partials, mismatched origins and cancellation without replacing valid data',async()=>{
  const browser=env(),cache=edition.createRankingCache(browser);
  await cache.writePartial(base,sample(100));
  const data=sample(200),[row]=data.rows;
  for(const changes of [{world:new URL(other).origin},{complete:true},{loadedAt:NaN},{completedSources:{}},
   {totalPages:1},{gaps:[]},{gaps:[{...data.gaps[0],type:'bad'}]},{gaps:[{...data.gaps[0],detail:'x'.repeat(257)}]},
   {gaps:[{...data.gaps[0],offset:null}]},{gaps:[{...data.gaps[0],reason:'coverage'}]},
   {gaps:[{...data.gaps[1],offset:null,reason:'coverage'}]},
   {rows:[]},{rows:[row,row]},...['id','pending','scavenge','total'].map((key,i)=>({rows:[{...row,[key]:['bad',{},0,55][i]}]}))]){
   await assert.rejects(cache.writePartial(base,{...data,...changes}));
  }
  const signal=AbortSignal.abort();
  await assert.rejects(cache.writePartial(base,data,{signal}),/cancelled/i);
  await assert.rejects(cache.readPartial(base,{signal}),/cancelled/i);
  assert.equal((await cache.readPartial(base)).loadedAt,100);
  const old=await raw(browser,(store,key)=>store.get(key));
  for(const changes of [{world:new URL(other).origin},{includeVillages:false},{schema:2},{rows:[{...row,loot:null}]}]){
   await raw(browser,(store,key)=>store.put({...old,...changes},key));
   assert.equal(await cache.readPartial(base),null);
  }
 });
}
