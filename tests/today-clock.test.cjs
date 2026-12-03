const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {parsePersonalToday,loadPersonalToday}=require('../scripts/combined-records.js');
const base='https://en999.tribalwars.net/game.php?screen=ranking&mode=in_a_day';
function html(type,time,date='03/12/2026'){
 return `<select>${['scavenge','loot_res','loot_vil'].map(value=>`<option value="${value}"${value===type?' selected':''}>${value}</option>`).join('')}</select><p>My score today: <b>10</b></p><table id="in_a_day_ranking_table"><tr>${'<th>x</th>'.repeat(5)}</tr></table><span id="serverDate">${date}</span><span id="serverTime">${time}</span>`;
}
function parse(text){return new JSDOM(text).window.document;}
test('raw single-digit server hours normalize before current-day pairing',async()=>{
 for(const [input,expected] of [['0:08:43','00:08:43'],['9:08:43','09:08:43'],['00:00:00','00:00:00'],['23:59:59','23:59:59']]){
  const document=parse(html('scavenge',input));try{assert.equal(parsePersonalToday(document,'scavenge').time,expected);}finally{document.defaultView.close();}
 }
 const result=await loadPersonalToday({url:base,delay:0,parseHTML:parse,fetch:async url=>({ok:true,url,text:async()=>html(new URL(url).searchParams.get('type'),'0:00:01')})});
 assert.equal(result.date,'2026-12-03');assert.equal(result.time,'00:00:01');assert.equal(result.total,20);
});
test('clock flexibility never admits invalid time, calendar dates or mixed server days',async()=>{
 for(const time of ['24:00:00','000:08:43','0:8:43','0:08:4','0:60:00','0:00:60']){
  const document=parse(html('scavenge',time));try{assert.throws(()=>parsePersonalToday(document,'scavenge'),/unsupported server date or time/);}finally{document.defaultView.close();}
 }
 const document=parse(html('scavenge','0:08:43','31/02/2026'));try{assert.throws(()=>parsePersonalToday(document,'scavenge'),/invalid server date/);}finally{document.defaultView.close();}
 await assert.rejects(loadPersonalToday({url:base,delay:0,parseHTML:parse,fetch:async url=>({ok:true,url,text:async()=>{const type=new URL(url).searchParams.get('type');return html(type,'0:00:01',type==='loot_vil'?'04/12/2026':'03/12/2026');}})}),/server day changed/);
});
test('unsupported-clock diagnostics expose only short numeric clock text',()=>{
 let document=parse(html('scavenge','24:08:43'));
 try{assert.throws(()=>parsePersonalToday(document,'scavenge'),error=>/date="03\/12\/2026"/.test(error.message)&&/time="24:08:43"/.test(error.message));}finally{document.defaultView.close();}
 document=parse(html('scavenge','https://example.invalid/?token=private'));
 try{assert.throws(()=>parsePersonalToday(document,'scavenge'),error=>!error.message.includes('private')&&!error.message.includes('https')&&error.message.includes('unsupported text'));}finally{document.defaultView.close();}
});
