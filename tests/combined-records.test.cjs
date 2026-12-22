const requestClock=require('./fixtures/request-clock.cjs');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const { IDBFactory } = require('fake-indexeddb');
const fs = require('node:fs');
const source = fs.existsSync('scripts/combined-records.js') ? require('../scripts/combined-records.js') : {};
const base = 'https://en999.tribalwars.net/game.php?village=88&screen=ranking&mode=in_a_day&type=scavenge';
function doc(html) { return new JSDOM(html).window.document; }
function page(rows, next = '', type = 'scavenge', offset = 0) {
 return `<select name="type"><option value="scavenge" ${type === 'scavenge' ? 'selected' : ''}></option><option value="loot_res" ${type === 'loot_res' ? 'selected' : ''}></option><option value="loot_vil" ${type === 'loot_vil' ? 'selected' : ''}></option></select><table id="in_a_day_ranking_table"><tr><th>Rank</th><th>Name</th><th>Tribe</th><th>Score</th><th>Date</th></tr>${rows.map(([id,n],i)=>`<tr><td>${offset+i+1}</td><td><a href="?screen=info_player&id=${id}">Player ${id}</a></td><td><a href="?screen=info_ally&id=5">Tribe</a></td><td>${n}</td><td>yesterday</td></tr>`).join('')}</table><table class="ranking-navigation"><tr><td>${next ? `<a href="?screen=ranking&mode=in_a_day&type=${type}&offset=${next}">next</a>`:''}</td></tr></table>`;
}
test('parses localized integer resource separators and rejects invalid scores',()=>{
 for(const value of ['1.234.567','1,234,567','1 234 567','1\u202f234\u202f567','1234567']) assert.equal(source.parseScore(value),1234567);
 for(const value of ['-12','1.2','abc','','9007199254740993']) assert.throws(()=>source.parseScore(value));
});
test('combines by player ID with complete-list zeroes and competition ties',()=>{
 const rec=(id,score)=>({id,name:`P${id}`,score,date:'today'});
 const result=source.combine([rec('1',100),rec('2',80),rec('3',10)],[rec('2',20),rec('4',90)]);
 assert.deepEqual(result.map(r=>[r.id,r.total,r.rank]),[['1',100,1],['2',100,1],['4',90,3],['3',10,4]]);
 assert.equal(result[0].loot,0);
});
test('parses actual-shaped markup and follows offset without localized labels',()=>{
 const p=source.parsePage(doc(page([['7','78<span>.</span>108']],1)),base,'scavenge');
 assert.equal(p.rows[0].score,78108); assert.equal(p.rows[0].id,'7'); assert.equal(new URL(p.next).searchParams.get('offset'),'1');
 assert.equal(new URL(p.next).origin,new URL(base).origin);
});
test('rejects login, malformed tables and cross-origin player links',()=>{
 assert.throws(()=>source.parsePage(doc('<form id="login_form"></form>'),base,'scavenge'));
 assert.throws(()=>source.parsePage(doc(page([['1','bad']])),base,'scavenge'));
 assert.throws(()=>source.parsePage(doc(page([['1','12']]).replace('?screen=info_player','https://evil.test/?screen=info_player')),base,'scavenge'));
});
test('loads both complete rankings sequentially across pages on the current world',async()=>{
 const urls=[];
 const result=await source.loadRankings({url:base,parseHTML:doc,...requestClock(),fetch:async(url)=>{
 urls.push(url); const u=new URL(url),type=u.searchParams.get('type'),offset=u.searchParams.get('offset');
 return {ok:true,url, text:async()=>type==='scavenge' ? (offset==='1'?page([['2','80']],'',type,1):page([['1','100']],1)) : page([['2','30']],'',type)};
 }});
 assert.equal(urls.length,4); assert.ok(urls.every(u=>new URL(u).host==='en999.tribalwars.net'));
 assert.deepEqual(result.map(r=>[r.id,r.total]),[['2',110],['1',100]]);
});
test('rejects repeated pages, unavailable scavenging, and failed requests',async()=>{
 const opts={url:base,parseHTML:doc,...requestClock()};
 await assert.rejects(source.loadRankings({...opts,fetch:async(url)=>({ok:true,url,text:async()=>page([['1','100']],1,new URL(url).searchParams.get('type'))})}),/repeat|duplicate|different page position/i);
 await assert.rejects(source.loadRankings({...opts,fetch:async(url)=>({ok:true,url,text:async()=>page([]).replace(/<option value="scavenge"[^>]*><\/option>/,'')})}),/scaveng/i);
 await assert.rejects(source.loadRankings({...opts,fetch:async()=>({ok:false,status:503})}),/503/);
});
test('cancellation stops collection without returning a partial ranking',async()=>{
 const controller=new AbortController(); controller.abort(); let calls=0;
 await assert.rejects(source.loadRankings({url:base,parseHTML:doc,signal:controller.signal,fetch:async()=>{calls++;}}),/abort|cancel/i);
 assert.equal(calls,0);
});
async function loadOnce(panel){
 const button=panel.querySelector('[data-action="load"]');
 const deadline=Date.now()+5000;
 while(button.disabled && Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,10));
 assert.equal(button.disabled,false,'IndexedDB confirms the first collection is available');
 await button.onclick();
 assert.match(panel.textContent,/Complete:/);
 assert.equal(panel.querySelector('[data-action="cancel"]').hidden,true);
 assert.equal(panel.querySelector('[data-action="refresh"]').disabled,true,'hourly cooldown starts on collection');
}
test('browser UI starts empty and renders definitive totals on completion',async()=>{
 const dom=new JSDOM('<div id="content_value"></div>',{url:base,runScripts:'outside-only'});
 dom.window.indexedDB=new IDBFactory();dom.window.confirm=()=>true;
 dom.window.fetch=async(url)=>({ok:true,url,text:async()=>page([['1','100']],'',new URL(url).searchParams.get('type'))});
 dom.window.eval(fs.readFileSync('scripts/combined-records.js','utf8'));
 const panel=dom.window.document.getElementById('sg-combined-records'); assert.ok(panel);
 assert.equal(panel.querySelectorAll('tbody tr').length,0);
 await loadOnce(panel);
 assert.match(panel.textContent,/200/); assert.match(panel.textContent,/Complete/);
 panel.querySelector('[data-action="close"]').click(); assert.equal(dom.window.document.getElementById('sg-combined-records'),null);
 dom.window.close();
});
test('synthetic saved-page fixture preserves dates and separate navigation',()=>{
 const html=fs.readFileSync('tests/fixtures/scavenge.html','utf8');
 const result=source.parsePage(doc(html),base,'scavenge');
 assert.deepEqual(result.rows.map(row=>[row.id,row.score,row.date]),[['101',78108,'30.11.2026'],['102',76108,'yesterday']]);
 assert.equal(new URL(result.next).searchParams.get('offset'),'2');
});
test('world and market URLs preserve village and sitter context without old parameters',()=>{
 for(const host of ['de234.die-staemme.de','nl99.tribalwars.nl','zz1.tribalwars.net']) {
 const url=source.gameURL(`https://${host}/game.php?village=99&t=55&screen=ranking&mode=in_a_day&type=scavenge&offset=500&junk=x`,{screen:'ranking',mode:'in_a_day',type:'loot_res',offset:0});
 const parsed=new URL(url); assert.equal(parsed.host,host); assert.equal(parsed.searchParams.get('t'),'55'); assert.equal(parsed.searchParams.get('village'),'99');assert.equal(parsed.searchParams.get('offset'),'0');assert.equal(parsed.searchParams.has('junk'),false);
 }
});
test('rejects a response displaying a different ranking category',()=>{
 const html=page([['1','100']]);
 assert.throws(()=>source.parsePage(doc(html),base.replace('type=scavenge','type=loot_res'),'loot_res'),/category/i);
});
test('rejects pagination gaps instead of claiming complete results',()=>{
 assert.throws(()=>source.parsePage(doc(page([['1','100']],50)),base,'scavenge'),/pagination/i);
});

async function loadedUI(rows, {lootRows=rows, villageRows=[], player, transformHTML=html=>html}={}) {
 const dom=new JSDOM('<div id="content_value"></div>',{url:base,runScripts:'outside-only'});
 dom.window.indexedDB=new IDBFactory();dom.window.confirm=()=>true;
 if(player) dom.window.game_data={player};
 let requests=0;const urls=[];
 dom.window.fetch=async(url)=>{
  requests++;urls.push(url);const type=new URL(url).searchParams.get('type');
  return {ok:true,status:200,url,text:async()=>new URL(url).pathname.startsWith('/map/kill_')?'1,1,123':new URL(url).pathname==='/map/player.txt'?'1,Player,5,1,12345,1':new URL(url).pathname==='/map/village.txt'?'1,Village,500,500,1,1,0':transformHTML(page(type==='scavenge'?rows:type==='loot_res'?lootRows:villageRows,'',type))};
 };
 dom.window.eval(fs.readFileSync('scripts/combined-records.js','utf8'));
 const panel=dom.window.document.getElementById('sg-combined-records');
 await loadOnce(panel);
 assert.equal(urls.at(-1),'https://en999.tribalwars.net/map/village.txt');assert.equal(requests,9);
 return {dom,panel,requests:()=>requests};
}
function change(window,field,value) {field.value=value;field.dispatchEvent(new window.Event('change'));}
test('current player and same tribe retain native row highlighting and safe cosmetic names',async()=>{
 const html=page([['1','100'],['2','80']]).replace('>Player 2</a>',' class="cosmetic-name cosmetic-name-blue unrelated" onclick="bad()">Player 2</a>');
 const parsed=source.parsePage(doc(html),base,'scavenge');
 assert.deepEqual(parsed.rows[1].classes,['cosmetic-name','cosmetic-name-blue']);
 const {dom,panel}=await loadedUI([['1','100'],['2','80']],{player:{id:1,ally:5},transformHTML:html=>html.replace('>Player 2</a>',' class="cosmetic-name cosmetic-name-blue unrelated" onclick="bad()">Player 2</a>')});
 try {
  const rows=panel.querySelectorAll('tbody tr');
  assert.ok(rows[0].classList.contains('lit'));
  assert.ok(rows[1].classList.contains('lit2'));
  assert.ok([...rows[0].cells].every(cell=>cell.classList.contains('lit-item')));
  assert.ok(rows[0].cells[2].classList.contains('nowrap'));
  const name=rows[1].cells[2].querySelector('a');
  assert.ok(name.classList.contains('cosmetic-name-blue'));assert.equal(name.classList.contains('unrelated'),false);assert.equal(name.hasAttribute('onclick'),false);
 } finally {dom.window.close();}
});
test('missing tribe identity does not highlight unrelated players',async()=>{
 const {dom,panel}=await loadedUI([['1','100'],['2','80']],{player:{id:9,ally:'0'}});
 try { assert.equal(panel.querySelectorAll('tr.lit, tr.lit2').length,0); }
 finally {dom.window.close();}
});
test('25 players default, page jumps and size changes navigate locally with input validation',async()=>{
 const input=Array.from({length:61},(_,i)=>[String(i+1),String(1000-i)]);
 const {dom,panel,requests}=await loadedUI(input);
 try {
  const tableRows=()=>panel.querySelectorAll('tbody tr');
  assert.equal(tableRows().length,25);
  assert.deepEqual([...panel.querySelectorAll('thead th')].map(th=>th.textContent),['Rank','Points','Player','Tribe','Combined','Plundered','Villages plundered','Scavenged','ODA','ODD','ODS','OD total']);
  assert.ok(panel.querySelector('[data-action="previous"]').disabled);
  assert.equal(panel.querySelector('[data-field="page-size"]').value,'25');
  let jump=panel.querySelector('[data-field="page-number"]');
  jump.value='3'; panel.querySelector('[data-action="go"]').click();
  assert.equal(tableRows().length,11); assert.equal(tableRows()[0].cells[0].textContent,'51');
  assert.ok(panel.querySelector('[data-action="next"]').disabled);
  for(const invalid of ['0','4','1.5','']) {
   jump=panel.querySelector('[data-field="page-number"]');jump.value=invalid;
   panel.querySelector('[data-action="go"]').click();
   assert.equal(tableRows()[0].cells[0].textContent,'51');
   assert.match(panel.querySelector('[data-role="page-error"]').textContent,/whole|valid|between/i);
  }
  panel.querySelector('[data-action="previous"]').click();
  assert.equal(tableRows()[0].cells[0].textContent,'26');
  change(dom.window,panel.querySelector('[data-field="page-size"]'),'50');
  assert.equal(tableRows().length,50);assert.equal(tableRows()[0].cells[0].textContent,'1');
  assert.equal(panel.querySelector('[data-field="page-number"]').value,'1');
  panel.querySelector('[data-action="next"]').click();
  assert.equal(tableRows().length,11);
  change(dom.window,panel.querySelector('[data-field="page-size"]'),'250');
  assert.equal(tableRows().length,61);
  assert.equal(requests(),9,'pagination makes no requests after the rankings and six public exports');
 } finally {dom.window.close();}
});
const recordDetail=cell=>cell.querySelector('[data-record-date]').dataset.recordDate;
test('scavenged and total percentages use global column leaders across output pages',async()=>{
 const input=Array.from({length:30},(_,i)=>[String(i+1),String(100-i)]);
 const loot=input.map(([id])=>[id,id==='30'?'10000':'0']);
 const {dom,panel}=await loadedUI(input,{lootRows:loot});
 try {
  let first=panel.querySelector('tbody tr');
  assert.match(recordDetail(first.cells[7]),/71% of player leader/);
  assert.match(first.cells[4].textContent,/\(100%\)/);
  const playerOne=[...panel.querySelectorAll('tbody tr')].find(row=>row.cells[2].textContent==='Player 1');
  assert.match(recordDetail(playerOne.cells[7]),/100% of player leader/);
  assert.match(playerOne.cells[4].textContent,/\(0\.99%\)/);
  panel.querySelector('[data-action="next"]').click();
  first=panel.querySelector('tbody tr');
  assert.match(recordDetail(first.cells[7]),/76% of player leader/);
  assert.equal(panel.querySelector('[data-field="page-number"]').value,'2');
 } finally {dom.window.close();}
});
test('leader ties show 100 percent and zero column has an undefined percentage',async()=>{
 const {dom,panel}=await loadedUI([['1','0'],['2','0']],{lootRows:[['1','10'],['2','10']]});
 try {
  for(const row of panel.querySelectorAll('tbody tr')) {
   assert.match(recordDetail(row.cells[7]),/Leader percentage unavailable/);
   assert.match(row.cells[4].textContent,/\(100%\)/);
  }
 } finally {dom.window.close();}
});

test('plundered percentages use their global leader and retain ties and zero handling',async()=>{
 const input=Array.from({length:30},(_,i)=>[String(i+1),String(5000-i*100)]);
 const loot=input.map(([id])=>[id,id==='30'?'100':id==='29'?'100':id==='1'?'50':'0']);
 const {dom,panel}=await loadedUI(input,{lootRows:loot});
 try {
  const playerOne=[...panel.querySelectorAll('tbody tr')].find(row=>row.cells[2].textContent==='Player 1');
  assert.equal(playerOne.cells[5].textContent,'50');assert.match(recordDetail(playerOne.cells[5]),/50% of player leader/);
  panel.querySelector('[data-action="next"]').click();
  for(const name of ['Player 29','Player 30']) {
   const row=[...panel.querySelectorAll('tbody tr')].find(row=>row.cells[2].textContent===name);
   assert.equal(row.cells[5].textContent,'100');assert.match(recordDetail(row.cells[5]),/100% of player leader/);
  }
 } finally {dom.window.close();}
 const zero=await loadedUI([['1','10']],{lootRows:[['1','0']]});
 try {assert.equal(zero.panel.querySelector('tbody tr').cells[5].textContent,'0');assert.match(recordDetail(zero.panel.querySelector('tbody tr').cells[5]),/Leader percentage unavailable/);}
 finally {zero.dom.window.close();}
});

function rankingServer(data,{clamp=false,invalidRanks=false}={}) {
 const calls=[];
 return {calls,fetch:async(url)=>{
  const u=new URL(url),type=u.searchParams.get('type'),requested=Number(u.searchParams.get('offset'));
  calls.push({type,offset:requested});
  const rows=data[type]||[],size=2;
  const offset=clamp && rows.length && requested>=rows.length ? Math.floor((rows.length-1)/size)*size : requested;
  let html=page(rows.slice(offset,offset+size),offset+size<rows.length?offset+size:'',type,offset);
  if(invalidRanks)html=html.replace(/<tr><td>\d+<\/td>/g,'<tr><td>?</td>');
  return {ok:true,url,text:async()=>html};
 }};
}
test('village records join by ID without adding players or changing resource totals',()=>{
 const rec=(id,score,date)=>({id,name:'Player '+id,score,date});
 const result=source.combine([rec('1',100,'a')],[rec('2',50,'b')],[rec('1',2204,'other day'),rec('9',999,'c')]);
 assert.deepEqual(result.map(r=>[r.id,r.total,r.villages,r.villagesDate]),[['1',100,2204,'other day'],['2',50,0,'—']]);
});
test('progress counts completed native pages without speculative totals',async()=>{
 const data={scavenge:[['1','100'],['2','90'],['3','80'],['4','70'],['5','60']],loot_res:[['1','10']],loot_vil:[['1','2204']]};
 const server=rankingServer(data),progress=[];
 const result=await source.loadRankings({url:base,parseHTML:doc,...requestClock(),fetch:server.fetch,onProgress:p=>progress.push(p)});
 assert.equal(result[0].villages,2204);
 const loading=progress.filter(p=>p.phase==='load');
 assert.deepEqual(loading.filter(p=>p.type==='scavenge').map(p=>[p.pages,p.totalPages]),[[1,null],[2,null],[3,3]]);
 assert.equal(loading.at(-1).overallPages,5);assert.equal(loading.at(-1).overallTotalPages,5);
 const keys=server.calls.map(c=>c.type+':'+c.offset);assert.equal(new Set(keys).size,keys.length);
});
test('the native chain avoids requests beyond the end on empty and clamping servers',async()=>{
 const data={scavenge:Array.from({length:8},(_,i)=>[String(i+1),String(100-i)]),loot_res:[],loot_vil:[]};
 for(const clamp of [false,true]) {
  const server=rankingServer(data,{clamp}),progress=[];
  const result=await source.loadRankings({url:base,parseHTML:doc,...requestClock(),fetch:server.fetch,onProgress:p=>progress.push(p)});
  assert.equal(result.length,8);
  assert.equal(progress.filter(p=>p.type==='scavenge').at(-1).totalPages,4);
  assert.deepEqual(server.calls.filter(c=>c.type==='scavenge').map(c=>c.offset),[0,2,4,6]);
 }
});
test('unproven ordinal ranks keep totals unknown until native traversal finishes',async()=>{
 const server=rankingServer({scavenge:[['1','10'],['2','9'],['3','8']],loot_res:[],loot_vil:[]},{invalidRanks:true}),progress=[];
 await source.loadRankings({url:base,parseHTML:doc,...requestClock(),fetch:server.fetch,onProgress:p=>progress.push(p)});
 const loading=progress.filter(p=>p.phase==='load' && p.type==='scavenge');
 assert.equal(loading[0].totalPages,null);assert.equal(loading.at(-1).totalPages,2);
});
test('failed and cancelled traversal never publishes partial records',async()=>{
 const server=rankingServer({scavenge:[['1','10'],['2','9'],['3','8']],loot_res:[],loot_vil:[]});
 await assert.rejects(source.loadRankings({url:base,parseHTML:doc,...requestClock(),fetch:async(url,opts)=>new URL(url).searchParams.get('offset')==='0'?server.fetch(url,opts):{ok:false,status:503}}),/503/);
 const controller=new AbortController();let calls=0;
 await assert.rejects(source.loadRankings({url:base,parseHTML:doc,...requestClock(),signal:controller.signal,fetch:async(url,opts)=>{calls++;if(calls===2)controller.abort();return server.fetch(url,opts);}}),/cancel|abort/i);
 assert.equal(calls,2);
});
test('plunder details show independent village record and date accessibly',async()=>{
 const {dom,panel}=await loadedUI([['1','100']],{lootRows:[['1','50']],villageRows:[['1','2204']],transformHTML:html=>html.includes('value="loot_vil" selected')?html.replace('yesterday','01.12.2026'):html});
 try {
  const row=panel.querySelector('tbody tr'),cell=row.cells[6];
  assert.equal(row.cells[5].textContent,'50');assert.match(recordDetail(row.cells[5]),/100% of player leader/);assert.equal(cell.textContent,'2,204');
  for(const index of [5,7])assert.match(row.cells[index].querySelector('[data-record-date]').dataset.recordDate,/yesterday/);
  assert.equal(cell.hasAttribute('title'),false);assert.match(cell.getAttribute('aria-label'),/01.12.2026/);
  assert.match(cell.getAttribute('aria-label'),/01.12.2026/);
 } finally {dom.window.close();}
});

test('ignored offsets retain forward navigation and never establish a false terminal count',async()=>{
 const progress=[];
 await assert.rejects(source.loadRankings({url:base,parseHTML:doc,...requestClock(),onProgress:p=>progress.push(p),fetch:async(url)=>{
  const type=new URL(url).searchParams.get('type');
  return {ok:true,url,text:async()=>type==='scavenge'?page([['1','10'],['2','9']],2,type):page([],'',type)};
 }}),/repeat|different page position/i);
 assert.equal(progress.find(p=>p.phase==='load'&&p.type==='scavenge').totalPages,null);
});
test('an unsupported native page stops traversal without guessing a total',async()=>{
 const server=rankingServer({scavenge:Array.from({length:10},(_,i)=>[String(i+1),String(100-i)]),loot_res:[],loot_vil:[]});
 const progress=[];
 await assert.rejects(source.loadRankings({url:base,parseHTML:doc,...requestClock(),onProgress:p=>progress.push(p),fetch:async(url,opts)=>{
  if(new URL(url).searchParams.get('offset')==='4')return {ok:true,url,text:async()=>'<p>No supported table at this offset</p>'};
  return server.fetch(url,opts);
 }}),{code:'UNSUPPORTED_RANKING_LAYOUT'});
 assert.ok(progress.filter(p=>p.type==='scavenge').every(p=>p.totalPages===null));
});

test('known category mismatch remains fatal on a structurally unsupported page',async()=>{
 const server=rankingServer({scavenge:Array.from({length:10},(_,i)=>[String(i+1),String(100-i)]),loot_res:[],loot_vil:[]});
 const progress=[];
 await assert.rejects(source.loadRankings({url:base,parseHTML:doc,...requestClock(),onProgress:p=>progress.push(p),fetch:async(url,opts)=>{
  const u=new URL(url);
  if(u.searchParams.get('type')==='scavenge' && u.searchParams.get('offset')==='4') return {ok:true,url,text:async()=>'<select><option value="scavenge"></option><option value="loot_res" selected></option></select>'};
  return server.fetch(url,opts);
 }}),/category/i);
 assert.deepEqual(progress.filter(p=>p.type==='scavenge').map(p=>p.pages),[1,2],'stop before appending the mismatched page');
});

test('empty pages with mechanical forward navigation confirm the boundary only once',async()=>{
 const data={scavenge:Array.from({length:8},(_,i)=>[String(i+1),String(100-i)]),loot_res:[],loot_vil:[]};
 const server=rankingServer(data),progress=[];
 const result=await source.loadRankings({url:base,parseHTML:doc,...requestClock(),onProgress:p=>progress.push(p),fetch:async(url,opts)=>{
  const u=new URL(url),offset=Number(u.searchParams.get('offset'));
  if(u.searchParams.get('type')==='scavenge' && offset===6)return {ok:true,url,text:async()=>page(data.scavenge.slice(6),8,'scavenge',6)};
  if(u.searchParams.get('type')==='scavenge' && offset===8) {
   const html=page([],10,'scavenge',offset).replace('</table>','<tr><td colspan="5">No records at this offset</td></tr></table>');
   return {ok:true,url,text:async()=>html};
  }
  return server.fetch(url,opts);
 }});
 assert.equal(result.length,8);
 const collection=progress.filter(p=>p.phase==='load' && p.type==='scavenge');
 assert.equal(collection[0].totalPages,null);
 assert.equal(server.calls.filter(c=>c.offset===10).length,1);
 assert.equal(collection.at(-1).totalPages,4);
});
test('collection pagination gaps remain fatal and expose numeric context without account data',()=>{
 let failure;
 try {source.parsePage(doc(page([['1','100']],50)),base,'scavenge');} catch(error) {failure=error;}
 assert.ok(failure);
 assert.equal(failure.code,'UNSUPPORTED_RANKING_PAGINATION');
 assert.match(failure.message,/category=scavenge/);
 assert.match(failure.message,/phase=ranking-page/);
 assert.match(failure.message,/requested offset=0/);
 assert.match(failure.message,/returned offset=0/);
 assert.match(failure.message,/rows=1/);
 assert.match(failure.message,/next offset=50/);
 assert.doesNotMatch(failure.message,/village=|Player 1|https:/);
});
test('localized source ranks remain ordinal across the thousand boundary',()=>{
 for(const separator of ['.',',',' ','\u00a0','\u202f']) {
  const html=page([['1','100'],['2','90'],['3','80']],1001,'scavenge',998)
   .replace(/<tr><td>(\d+)<\/td>/g,(_,rank)=>`<tr><td>${rank.length>3?rank.slice(0,-3)+separator+rank.slice(-3):rank}</td>`);
  const parsed=source.parsePage(doc(html),base+'&offset=998','scavenge',true,3);
  assert.equal(parsed.ordinal,true);assert.equal(parsed.actualOffset,998);
  assert.deepEqual(parsed.rows.map(row=>row.sourceRank),[999,1000,1001]);
 }
});
test('mechanical next links on full, short and empty pages yield exact totals at completion',async()=>{
 for(const length of [8,7]) {
  const data={scavenge:Array.from({length},(_,i)=>[String(i+1),String(100-i)]),loot_res:[['1','3'],['2','2'],['3','1']],loot_vil:[]};
  const progress=[],calls=[];
  const result=await source.loadRankings({url:base,parseHTML:doc,...requestClock(),onProgress:p=>progress.push(p),fetch:async(url)=>{
   const u=new URL(url),type=u.searchParams.get('type'),offset=Number(u.searchParams.get('offset'));
   calls.push(type+':'+offset);
   return {ok:true,url,text:async()=>page(data[type].slice(offset,offset+2),offset+2,type,offset)};
  }});
  const loading=progress.filter(p=>p.phase==='load');
  assert.equal(result.length,length);
  assert.equal(loading.filter(p=>p.type==='scavenge').at(-1).totalPages,4);
  assert.equal(loading.at(-1).overallPages,7);assert.equal(loading.at(-1).overallTotalPages,7);
  // Only a full page at offset 6 needs the linked blank at 8 reread.
  // A short final page has already checked 8 as its empty successor.
  const offsets=length===8?[0,2,4,6,8,8,10]:[0,2,4,6,8,10];
  assert.deepEqual(calls.filter(c=>c.startsWith('scavenge:')),offsets.map(offset=>'scavenge:'+offset));
  assert.deepEqual(calls.filter(c=>c.startsWith('loot_res:')),['loot_res:0','loot_res:2','loot_res:4','loot_res:6']);
  // A blank opening page with Next uses one recheck and one boundary check.
  assert.deepEqual(calls.filter(c=>c.startsWith('loot_vil:')),['loot_vil:0','loot_vil:0','loot_vil:2']);
  assert.equal(loading.at(-1).requests,calls.length);
 }
});
test('progress reports page counts without exposing player data',async()=>{
 const server=rankingServer({scavenge:[['1','10'],['2','9'],['3','8']],loot_res:[],loot_vil:[]},{invalidRanks:true}),progress=[];
 await source.loadRankings({url:base,parseHTML:doc,...requestClock(),fetch:server.fetch,onProgress:p=>progress.push(p)});
 const first=progress.find(p=>p.phase==='load'&&p.type==='scavenge');
 assert.equal(first.totalPages,null);assert.equal(first.pages,1);
 assert.doesNotMatch(JSON.stringify(first),/Player 1|village=|https:/);
});
test('known fixed source page size permits a short last page but rejects real skips',()=>{
 const short=page([['3','80']],4,'scavenge',2);
 const parsed=source.parsePage(doc(short),base+'&offset=2','scavenge',false,2);
 assert.equal(new URL(parsed.next).searchParams.get('offset'),'4');
 assert.throws(()=>source.parsePage(doc(page([['3','80']],5,'scavenge',2)),base+'&offset=2','scavenge',false,2),/pagination gap/i);
});
test('short occupied source page followed by another occupied page is rejected as a hole',async()=>{
 const progress=[];
 await assert.rejects(source.loadRankings({url:base,parseHTML:doc,...requestClock(),onProgress:p=>progress.push(p),fetch:async(url)=>{
  const u=new URL(url),type=u.searchParams.get('type'),offset=Number(u.searchParams.get('offset'));
  const rows=type!=='scavenge'?[]:offset===0?[['1','10'],['2','9']]:offset===2?[['3','8']]:offset===4?[['5','7']]:[];
  return {ok:true,url,text:async()=>page(rows,type==='scavenge' && offset<6?offset+2:'',type,offset)};
 }}),/short|incomplete|hole/i);
});
test('progress distinguishes finished categories from those still loading',async()=>{
 const server=rankingServer({scavenge:[['1','10']],loot_res:[['1','10'],['2','9'],['3','8']],loot_vil:[]}),progress=[];
 await source.loadRankings({url:base,parseHTML:doc,...requestClock(),onProgress:p=>progress.push(p),fetch:async(url,opts)=>{
  const response=await server.fetch(url,opts);
  if(new URL(url).searchParams.get('type')==='loot_res') {const original=response.text;response.text=async()=>(await original()).replace(/<tr><td>\d+<\/td>/g,'<tr><td>?</td>');}
  return response;
 }});
 const first=progress.find(p=>p.type==='loot_res'&&p.pages===1);
 assert.ok(first);assert.equal(first.categoryProgress.find(p=>p.type==='scavenge').total,1);assert.equal(first.overallTotalPages,null);
 assert.equal(first.categoryProgress.find(p=>p.type==='loot_res').total,null);
 assert.equal(progress.at(-1).overallTotalPages,4);
});
test('localized ordinal evidence yields exact multi-page totals above one thousand records',async()=>{
 const input=Array.from({length:1050},(_,i)=>[String(i+1),String(2000-i)]),progress=[];
 const result=await source.loadRankings({url:base,parseHTML:doc,...requestClock(),onProgress:p=>progress.push(p),fetch:async(url)=>{
  const u=new URL(url),type=u.searchParams.get('type'),offset=Number(u.searchParams.get('offset'));
  const rows=type==='scavenge'?input.slice(offset,offset+25):[];
  const html=page(rows,type==='scavenge' && offset+25<input.length?offset+25:'',type,offset)
   .replace(/<tr><td>(\d+)<\/td>/g,(_,rank)=>`<tr><td>${Number(rank).toLocaleString('de-DE')}</td>`);
  return {ok:true,url,text:async()=>html};
 }});
 const first=progress.find(p=>p.phase==='load'&&p.type==='scavenge');
 assert.equal(first.totalPages,null);assert.equal(progress.filter(p=>p.type==='scavenge').at(-1).totalPages,42);assert.equal(progress.at(-1).overallTotalPages,44);assert.equal(result.length,1050);
});

test('Find me uses the sorted player index across ties and page sizes without refetching',async()=>{
 const input=Array.from({length:61},(_,i)=>[String(i+1),'100']);
 const {dom,panel,requests}=await loadedUI(input,{player:{id:51,ally:5}});
 try {
  const scrolled=[];
  dom.window.HTMLElement.prototype.scrollIntoView=function(){scrolled.push(this);};
  const go=()=>panel.querySelector('[data-action="self"]');
  assert.ok(go(),'self navigation button is rendered');assert.equal(go().textContent,'Find me');assert.equal(go().disabled,false);
  go().click();
  assert.equal(panel.querySelector('[data-field="page-number"]').value,'3');
  let self=panel.querySelector('tbody tr.lit');assert.equal(self.cells[2].textContent,'Player 51');
  assert.equal(self.cells[0].textContent,'1','competition rank must not determine page');
  assert.equal(scrolled.at(-1),self);assert.equal(dom.window.document.activeElement,self);
  change(dom.window,panel.querySelector('[data-field="page-size"]'),'50');
  go().click();
  assert.equal(panel.querySelector('[data-field="page-number"]').value,'2');
  assert.equal(panel.querySelector('[data-field="page-size"]').value,'50');
  assert.equal(panel.querySelector('tbody tr.lit').cells[2].textContent,'Player 51');
  change(dom.window,panel.querySelector('[data-field="page-size"]'),'250');
  go().click();
  assert.equal(panel.querySelector('[data-field="page-number"]').value,'1');
  assert.equal(panel.querySelector('[data-field="page-size"]').value,'250');
  assert.equal(requests(),9,'self navigation makes no requests after the rankings and six public exports');
 } finally {dom.window.close();}
});
test('Find me is disabled with an explanation when identity or record is unavailable',async()=>{
 for(const player of [undefined,{id:99,ally:5}]) {
  const {dom,panel}=await loadedUI([['1','100']],{player});
  try {
   const go=panel.querySelector('[data-action="self"]');
   assert.ok(go);assert.equal(go.disabled,true);
   assert.match(go.title,player ? /not.*listed|no.*record/i : /identity|unavailable|identify/i);
   assert.equal(panel.querySelector('[data-field="page-number"]').value,'1');
  } finally {dom.window.close();}
 }
});

test('native clamped terminal pagination ignores page actions and links outside its navigation table',()=>{
 const html=fs.readFileSync('tests/fixtures/clamped-scavenge.html','utf8');
 const result=source.parsePage(doc(html),base+'&offset=3200','scavenge',true,25);
 assert.equal(result.rows.length,12);assert.equal(result.actualOffset,2425);assert.equal(result.next,null);
 assert.deepEqual(result.rows.map(row=>row.sourceRank),Array.from({length:12},(_,i)=>2426+i));
});
test('clamped native pages with current-page fragment actions establish 98 source pages',async()=>{
 const progress=[],calls=[];
 const result=await source.loadRankings({url:base,parseHTML:doc,...requestClock(),onProgress:p=>progress.push(p),fetch:async(url)=>{
  const u=new URL(url),type=u.searchParams.get('type'),requested=Number(u.searchParams.get('offset'));
  calls.push({type,offset:requested});
  const count=type==='scavenge'?2437:1,size=25;
  const offset=requested>=count?Math.floor((count-1)/size)*size:requested;
  const rows=Array.from({length:Math.min(size,count-offset)},(_,i)=>[String(offset+i+1),String(10000-offset-i)]);
  let html=page(rows,offset+size<count?offset+size:'',type,offset);
  html=`<a href="${url}#">Page action</a>`+html+`<div><a href="${url}#">Footer action</a><a href="?screen=ranking&mode=in_a_day&type=${type}&offset=9000">Unrelated bookmark</a></div>`;
  return {ok:true,url,text:async()=>html};
 }});
 const loading=progress.filter(p=>p.phase==='load');
 assert.equal(loading.filter(p=>p.type==='scavenge').at(-1).totalPages,98);
 assert.equal(loading.at(-1).overallPages,100);assert.equal(loading.at(-1).overallTotalPages,100);
 assert.equal(result.length,2437);assert.equal(new Set(result.map(row=>row.id)).size,2437);
 assert.ok(calls.every(c=>c.offset<=2425));
 assert.equal(calls.filter(c=>c.type==='scavenge' && c.offset===2425).length,1);
});

test('fatal collection layout errors identify category and source offset without private context',async()=>{
 let failure;
 try {
  await source.loadRankings({url:base,parseHTML:doc,...requestClock(),fetch:async(url)=>{
   const u=new URL(url),type=u.searchParams.get('type'),offset=Number(u.searchParams.get('offset'));
   return {ok:true,url,text:async()=>type==='scavenge' && offset===2 ? '<p>Unexpected response layout</p>' : page(type==='scavenge'?[['1','10'],['2','9']]:[],type==='scavenge'?2:'',type,offset)};
  }});
 } catch(error) {failure=error;}
 assert.equal(failure?.code,'UNSUPPORTED_RANKING_LAYOUT');
 assert.match(failure.message,/category=scavenge/);assert.match(failure.message,/phase=ranking-page/);assert.match(failure.message,/requested offset=2/);
 assert.doesNotMatch(failure.message,/village=|https:|Player/);
});

test('a nonempty ranking without its native navigation table is unsupported rather than complete',()=>{
 const html=page([['1','10']]).replace(/<table class="ranking-navigation">[\s\S]*?<\/table>/,'<div>Changed layout</div>');
 assert.throws(()=>source.parsePage(doc(html),base,'scavenge'),error=>error.code==='UNSUPPORTED_RANKING_LAYOUT');
});
test('native next links may have fragments while current-offset actions inside navigation are ignored',()=>{
 const html=page([['1','10']],1)
  .replace('offset=1">next','offset=1#ranking">next')
  .replace('</td></tr></table>','<a href="?screen=ranking&mode=in_a_day&type=scavenge&offset=0#">Current action</a></td></tr></table>');
 const result=source.parsePage(doc(html),base,'scavenge');
 assert.equal(new URL(result.next).searchParams.get('offset'),'1');
});

test('a Rank or Search form table is not mistaken for missing terminal pagination',()=>{
 const html=page([['1','10']]).replace(/<table class="ranking-navigation">[\s\S]*?<\/table>/,'<table><tr><td><form><input name="rank"><button>Go</button></form></td></tr></table>');
 assert.throws(()=>source.parsePage(doc(html),base,'scavenge'),error=>error.code==='UNSUPPORTED_RANKING_LAYOUT');
});
