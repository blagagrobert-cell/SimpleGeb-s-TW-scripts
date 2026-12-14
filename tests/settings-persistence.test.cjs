const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {mount}=require('../scripts/combined-records.js');
const base='https://en999.tribalwars.net/game.php?village=88&t=secret&screen=ranking&mode=in_a_day';
const key=(origin='https://en999.tribalwars.net',world='en999')=>`sg-combined-records:settings:v1:${origin}:${world}`;
const preferences={version:1,comparison:'7',pageSize:100,view:'tribes',tribeOnly:true,selectedTribe:'6',includeVillages:false,requestDelay:300,requestMaximum:6};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const rows=[5,6].map((tribe,i)=>({id:String(i+1),name:'Player '+i,classes:[],href:'?screen=info_player&id='+(i+1),tribe:{id:String(tribe),name:'Tribe '+tribe,href:'?screen=info_ally&id='+tribe},scavenge:100,loot:50,total:150,villages:3,scavengeDate:'yesterday',lootDate:'yesterday',villagesDate:'yesterday',rank:1}));
async function setup({url=base,world='en999',entries={},broken=false}={}){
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
test('accepted preferences persist per world and restore before cache selection without ranking requests',async()=>{
 const first=await setup();let stored;
 try{
  first.change('comparison','7');first.change('page-size',100);first.change('tribe','6');first.change('tribe-only',true);first.change('view','tribes');first.change('request-interval',300);first.change('maximum-requests',6);first.change('include-villages',false);await tick();
  stored=first.dom.window.localStorage.getItem(key());assert.deepEqual(JSON.parse(stored),preferences);assert.doesNotMatch(stored,/secret|village|Player|href/);assert.equal(first.requests(),0);
 }finally{first.dom.window.close();}
 const second=await setup({url:base.replace('village=88','village=999'),entries:{[key()]:stored}});
 try{
  assert.deepEqual(second.reads,[false]);assert.equal(second.field('comparison').value,'7');assert.equal(second.field('page-size').value,'100');assert.equal(second.field('view').value,'tribes');assert.equal(second.field('tribe').value,'6');assert.equal(second.field('tribe-only').checked,true);assert.equal(second.field('include-villages').checked,false);assert.equal(second.field('request-interval').value,'300');assert.equal(second.field('maximum-requests').value,'6');assert.equal(second.requests(),0);
  assert.equal(second.field('page-number').value,'1');assert.equal(second.field('search').value,'');
 }finally{second.dom.window.close();}
});
test('world and origin isolation retain fresh defaults and own tribe',async()=>{
 for(const options of [{world:'en998'},{url:base.replace('en999.','en998.')}]){
  const x=await setup({...options,entries:{[key()]:JSON.stringify(preferences)}});
  try{assert.deepEqual(x.reads,[true]);assert.equal(x.field('page-size').value,'25');assert.equal(x.field('view').value,'players');assert.equal(x.field('tribe').value,'5');assert.equal(x.field('tribe-only').checked,false);assert.equal(x.field('request-interval').value,'50');assert.equal(x.field('maximum-requests').value,'32');}finally{x.dom.window.close();}
 }
});
test('expanded request trials can be selected and restored without changing defaults or making requests',async()=>{
 for(const [requestDelay,requestMaximum] of [[25,32],[50,64]]){
  const first=await setup();let stored;
  try{assert.equal(first.field('request-interval').value,'50');assert.equal(first.field('maximum-requests').value,'32');first.change('request-interval',requestDelay);first.change('maximum-requests',requestMaximum);stored=first.dom.window.localStorage.getItem(key());assert.equal(first.requests(),0);}finally{first.dom.window.close();}
  const second=await setup({entries:{[key()]:stored}});try{assert.equal(second.field('request-interval').value,String(requestDelay));assert.equal(second.field('maximum-requests').value,String(requestMaximum));assert.equal(second.requests(),0);}finally{second.dom.window.close();}
 }
});
test('malformed or unsupported preferences never change defaults or prevent cached rankings',async()=>{
 for(const stored of ['{',JSON.stringify({...preferences,version:2}),JSON.stringify({...preferences,requestDelay:1}),JSON.stringify({...preferences,requestDelay:75}),JSON.stringify({...preferences,requestMaximum:65}),JSON.stringify({...preferences,requestMaximum:999}),JSON.stringify({...preferences,selectedTribe:'?secret=token'})]){
  const x=await setup({entries:{[key()]:stored}});
  try{assert.deepEqual(x.reads,[true]);assert.equal(x.field('page-size').value,'25');assert.equal(x.field('maximum-requests').value,'32');assert.ok(x.panel.querySelector('[data-role="ranking-table"]'));assert.equal(x.requests(),0);}finally{x.dom.window.close();}
 }
});
test('unavailable storage is nonfatal and controls still work',async()=>{
 for(const broken of [true,false]){
  const x=await setup({broken});
  try{
   if(!broken)Object.defineProperty(x.dom.window,'localStorage',{value:{setItem(){throw Error('Storage quota reached');}}});
   x.change('page-size',50);x.change('request-interval',300);assert.equal(x.field('page-size').value,'50');assert.equal(x.field('request-interval').value,'300');assert.equal(x.requests(),0);
  }finally{x.dom.window.close();}
 }
});
