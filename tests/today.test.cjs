const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const source=require('../scripts/combined-records.js');
const base='https://en999.tribalwars.net/game.php?village=88&t=123&screen=ranking&mode=in_a_day&offset=500';
function html(type,value='0',date='02/12/2026',time='12:34:56'){
 return `<select>${['scavenge','loot_res','loot_vil'].map(t=>`<option value="${t}" ${t===type?'selected':''}>${t}</option>`).join('')}</select><p>My score today: <b>${value}</b></p><table id="in_a_day_ranking_table"><tr>${['Rank','Name','Tribe','Score','Date'].map(x=>`<th>${x}</th>`).join('')}</tr></table><table></table><span id="serverDate">${date}</span><span id="serverTime">${time}</span>`;
}
const parse=text=>new JSDOM(text).window.document;

test('today parser reads the native own score, including explicit zero and localized separators',()=>{
 assert.deepEqual(source.parsePersonalToday(parse(html('scavenge','0')),'scavenge'),{type:'scavenge',value:0,date:'2026-12-02',time:'12:34:56'});
 assert.equal(source.parsePersonalToday(parse(html('loot_res','127.296')),'loot_res').value,127296);
 assert.equal(source.parsePersonalToday(parse(html('loot_vil','1.991')),'loot_vil').value,1991);
 assert.equal(source.parsePersonalToday(parse(html('scavenge','39 346').replace('My score today','Mon score du jour')),'scavenge').value,39346);
});

test('today parser refuses wrong categories, missing own score, login pages and invalid server dates',()=>{
 for(const [text,type] of [[html('loot_res'),'scavenge'],[html('scavenge').replace('<p>My score today: <b>0</b></p>',''),'scavenge'],[html('scavenge')+'<input type="password">','scavenge'],[html('scavenge','0','31/02/2026'),'scavenge'],[html('scavenge','0','02/12/2026','24:01:00'),'scavenge'],[html('loot_vil'),'kill_att']])assert.throws(()=>source.parsePersonalToday(parse(text),type));
});

test('personal today loader uses exactly three paced fresh page-zero reads in the current world and context',async()=>{
 let now=0,active=0,maxActive=0;const calls=[];
 const result=await source.loadPersonalToday({url:base,clock:()=>now,wait:async ms=>{now+=ms;},parseHTML:parse,fetch:async(url,options)=>{
  calls.push({url,time:now,options});active++;maxActive=Math.max(maxActive,active);now+=80;
  const type=new URL(url).searchParams.get('type');
  return {ok:true,url,text:async()=>{now+=20;active--;return html(type,type==='scavenge'?'15':type==='loot_res'?'20':'7',undefined,type==='scavenge'?'12:34:55':'12:34:56');}};
 }});
 assert.deepEqual(result,{scavenge:15,loot:20,villages:7,total:35,date:'2026-12-02',time:'12:34:55–12:34:56'});
 assert.ok(maxActive<=3);assert.equal(calls[0].time,0);assert.ok(calls.slice(1).every((call,index)=>call.time-calls[index].time>=300));
 assert.deepEqual(calls.map(c=>c.url),['scavenge','loot_res','loot_vil'].map(type=>`https://en999.tribalwars.net/game.php?village=88&t=123&screen=ranking&mode=in_a_day&type=${type}&offset=0`));
 assert.ok(calls.every(c=>c.options.credentials==='same-origin'&&c.options.redirect==='manual'&&c.options.cache==='no-store'));
});

test('verified initial resource values fetch only the missing village category and validate all supplied parts',async()=>{
 const initialValues=new Map(['scavenge','loot_res'].map(type=>[type,source.parsePersonalToday(parse(html(type,'10')),type)])),calls=[];
 const result=await source.loadPersonalToday({url:base,initialValues,parseHTML:parse,fetch:async url=>{calls.push(url);return {ok:true,url,text:async()=>html('loot_vil','250')};}});
 assert.equal(calls.length,1);assert.equal(new URL(calls[0]).searchParams.get('type'),'loot_vil');assert.equal(result.villages,250);assert.equal(result.total,20);
 for(const broken of [{...initialValues.get('scavenge'),value:-1},{...initialValues.get('scavenge'),type:'loot_res'},{...initialValues.get('scavenge'),date:'2026-02-31'},{...initialValues.get('scavenge'),time:'24:10:00'}])await assert.rejects(source.loadPersonalToday({url:base,initialValues:new Map([['scavenge',broken]]),parseHTML:parse,fetch:()=>{throw Error('must not fetch malformed initial values');}}),/initial|invalid|unsupported/i);
});

test('village values from another server day cannot complete an otherwise valid resource pair',async()=>{
 const initialValues=new Map(['scavenge','loot_res'].map(type=>[type,source.parsePersonalToday(parse(html(type,'10')),type)]));
 await assert.rejects(source.loadPersonalToday({url:base,initialValues,parseHTML:parse,fetch:async url=>({ok:true,url,text:async()=>html('loot_vil','2','03/12/2026')})}),/day|date/i);
});

test('preloaded personal values cannot bypass cancellation or admit an unknown category',async()=>{
 const initialValues=new Map(['scavenge','loot_res','loot_vil'].map(type=>[type,source.parsePersonalToday(parse(html(type,'1')),type)])),controller=new AbortController();controller.abort();
 await assert.rejects(source.loadPersonalToday({url:base,signal:controller.signal,initialValues,parseHTML:parse,fetch:()=>{throw Error('must not fetch');}}),/cancel|abort/i);
 await assert.rejects(source.loadPersonalToday({url:base,initialValues:new Map([['unknown',initialValues.get('scavenge')]]),parseHTML:parse,fetch:()=>{throw Error('must not fetch');}}),/initial|invalid|unsupported/i);
});

test('today loader never combines different server days or unsafe totals',async()=>{
 for(const overflow of [false,true])await assert.rejects(source.loadPersonalToday({url:base,delay:0,parseHTML:parse,fetch:async url=>{
  const type=new URL(url).searchParams.get('type');return {ok:true,url,text:async()=>html(type,overflow?String(Number.MAX_SAFE_INTEGER):'20',!overflow&&type==='loot_res'?'03/12/2026':'02/12/2026')};
 }}),overflow?/range|integer|total/i:/day|date/i);
});

test('cancellation during the pacing wait prevents the second personal request',async()=>{
 const controller=new AbortController();let calls=0,now=0;
 await assert.rejects(source.loadPersonalToday({url:base,signal:controller.signal,clock:()=>now,wait:async ms=>{now+=ms;controller.abort();},parseHTML:parse,fetch:async url=>{calls++;return {ok:true,url,text:async()=>html('scavenge')};}}),/cancel|abort/i);
 assert.equal(calls,1);
});

test('personal request timeout covers each response body through bounded retry exhaustion',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});let calls=0,now=0;const signals=[];
 const initialValues=new Map(['loot_res','loot_vil'].map(type=>[type,source.parsePersonalToday(parse(html(type)),type)]));
 const loading=source.loadPersonalToday({url:base,initialValues,clock:()=>now,wait:async ms=>{now+=ms;},parseHTML:parse,fetch:async(url,{signal})=>{calls++;signals.push(signal);return {ok:true,url,text:()=>new Promise((resolve,reject)=>signal.addEventListener('abort',()=>reject(Error('body aborted')),{once:true}))};}});
 const rejected=assert.rejects(loading,/abort|timeout/i);
 await new Promise(resolve=>setImmediate(resolve));assert.equal(calls,1);
 for(let attempt=0;attempt<3;attempt++){t.mock.timers.tick(20000);await new Promise(resolve=>setImmediate(resolve));assert.equal(signals[attempt].aborted,true);assert.equal(calls,Math.min(attempt+2,3));}
 await rejected;assert.equal(calls,3);assert.ok(signals.every(signal=>signal.aborted));
});
