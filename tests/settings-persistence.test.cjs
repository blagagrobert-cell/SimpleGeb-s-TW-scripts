const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const development=require('../scripts/combined-records.js');
const library=require('../scripts/library/combined-records.js');
const base='https://en999.tribalwars.net/game.php?village=88&t=secret&screen=ranking&mode=in_a_day';
const key=(namespace='settings')=>`sg-combined-records:${namespace}:v1:https://en999.tribalwars.net:en999`;
const preferences={version:1,comparison:'7',pageSize:100,view:'tribes',tribeOnly:true,selectedTribe:'6',includeVillages:false};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const rows=[5,6].map((tribe,i)=>({id:String(i+1),name:'Player '+i,classes:[],href:'?screen=info_player&id='+(i+1),tribe:{id:String(tribe),name:'Tribe '+tribe,href:'?screen=info_ally&id='+tribe},scavenge:100,loot:50,total:150,villages:3,scavengeDate:'yesterday',lootDate:'yesterday',villagesDate:'yesterday',rank:1}));
async function setup({mount=development.mount,url=base,world='en999',entries={},broken=false}={}){
 const dom=new JSDOM('<div id="content_value"></div>',{url}),reads=[];
 dom.window.game_data={world,player:{id:1,ally:5}};
 for(const [name,value] of Object.entries(entries))dom.window.localStorage.setItem(name,value);
 if(broken)Object.defineProperty(dom.window,'localStorage',{get(){throw Error('Storage disabled');}});
 let requests=0;dom.window.fetch=()=>{requests++;throw Error('Unexpected game fetch');};
 mount(dom.window,{read:async(_url,options)=>{reads.push(options.includeVillages);return {rows,loadedAt:Date.UTC(2026,11,2),includeVillages:options.includeVillages};},write:async()=>{}},async()=>{requests++;throw Error('Unexpected full load');});
 await tick();
 const panel=dom.window.document.getElementById('sg-combined-records');
 const field=name=>panel.querySelector(`[data-field="${name}"]`);
 const change=(name,value)=>{const element=field(name);if(element.type==='checkbox')element.checked=value;else element.value=String(value);element.dispatchEvent(new dom.window.Event('change'));};
 return {dom,panel,field,change,reads,requests:()=>requests};
}
function assertRestored(x){
 assert.deepEqual(x.reads,[false]);
 assert.equal(x.field('comparison').value,'7');
 assert.equal(x.field('page-size').value,'100');
 assert.equal(x.field('view').value,'tribes');
 assert.equal(x.field('tribe').value,'6');
 assert.equal(x.field('tribe-only').checked,true);
 assert.equal(x.field('include-villages').checked,false);
 assert.equal(x.requests(),0);
}
test('accepted preferences persist per world and restore before cache selection without ranking requests',async()=>{
 const first=await setup();let stored;
 try{
  first.change('comparison','7');first.change('page-size',100);first.change('tribe','6');first.change('tribe-only',true);first.change('view','tribes');first.change('include-villages',false);await tick();
  stored=first.dom.window.localStorage.getItem(key());assert.deepEqual(JSON.parse(stored),preferences);assert.doesNotMatch(stored,/secret|village|Player|href/);assert.equal(first.requests(),0);
 }finally{first.dom.window.close();}
 const second=await setup({url:base.replace('village=88','village=999'),entries:{[key()]:stored}});
 try{
  assertRestored(second);
  assert.equal(second.field('page-number').value,'1');assert.equal(second.field('search').value,'');
 }finally{second.dom.window.close();}
});
test('world and origin isolation retain fresh defaults and own tribe',async()=>{
 for(const options of [{world:'en998'},{url:base.replace('en999.','en998.')}]){
  const x=await setup({...options,entries:{[key()]:JSON.stringify(preferences)}});
  try{assert.deepEqual(x.reads,[true]);assert.equal(x.field('page-size').value,'25');assert.equal(x.field('view').value,'players');assert.equal(x.field('tribe').value,'5');assert.equal(x.field('tribe-only').checked,false);}finally{x.dom.window.close();}
 }
});
for(const [edition,mount,namespace] of [['development',development.mount,'settings'],['Library',library.mount,'library-settings']]){
 test(`${edition} restores display settings and drops legacy request speeds on the next save`,async()=>{
  for(const legacy of [{requestDelay:25,requestMaximum:64},{requestDelay:1,requestMaximum:999},{}]){
   const settingsKey=key(namespace);
   const x=await setup({mount,entries:{[settingsKey]:JSON.stringify({...preferences,...legacy})}});
   try{
    assertRestored(x);
    assert.equal(x.field('request-interval'),null);
    assert.equal(x.field('maximum-requests'),null);
    assert.equal(x.panel.querySelector('[data-role="request-limits"]').textContent,'300 ms between requests · 3 simultaneous requests max.');
    x.change('page-size',50);
    assert.deepEqual(JSON.parse(x.dom.window.localStorage.getItem(settingsKey)),{...preferences,pageSize:50});
    assert.equal(x.requests(),0);
   }finally{x.dom.window.close();}
  }
 });
}
test('malformed or unsupported preferences never change defaults or prevent cached rankings',async()=>{
 for(const stored of ['{',JSON.stringify({...preferences,version:2}),JSON.stringify({...preferences,pageSize:75}),JSON.stringify({...preferences,selectedTribe:'?secret=token'})]){
  const x=await setup({entries:{[key()]:stored}});
  try{assert.deepEqual(x.reads,[true]);assert.equal(x.field('page-size').value,'25');assert.ok(x.panel.querySelector('[data-role="ranking-table"]'));assert.equal(x.requests(),0);}finally{x.dom.window.close();}
 }
});
test('unavailable storage is nonfatal and controls still work',async()=>{
 for(const broken of [true,false]){
  const x=await setup({broken});
  try{
   if(!broken)Object.defineProperty(x.dom.window,'localStorage',{value:{setItem(){throw Error('Storage quota reached');}}});
   x.change('page-size',50);x.change('comparison','7');assert.equal(x.field('page-size').value,'50');assert.equal(x.field('comparison').value,'7');assert.equal(x.requests(),0);
  }finally{x.dom.window.close();}
 }
});
