const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {parsePersonalToday}=require('../scripts/combined-records.js');
function page(content,{beforeSelect='',rows='',between='',type='scavenge'}={}) {
 return new JSDOM(`${beforeSelect}<select>${['scavenge','loot_res','loot_vil'].map(value=>`<option value="${value}" ${value===type?'selected':''}>${value}</option>`).join('')}</select>${content}${between}<table id="in_a_day_ranking_table"><tr><th>Rank</th><th>Name</th><th>Tribe</th><th>Score</th><th>Date</th></tr>${rows}</table><span id="serverDate">02/12/2026</span><span id="serverTime">12:34:56</span>`).window.document;
}
const score='<p>My score today: <b>123.456</b></p>';
const notice="<p>That's a new personal best! (Leaderboard will be updated at the end of the day)</p>";

test('today score survives a personal-best notice inside its paragraph',()=>{
 for(const suffix of ["<br>That's a new personal best!","<br><span>That's a <strong>new personal best!</strong></span>"])
  assert.deepEqual(parsePersonalToday(page(`<p>My score today: <b>123.456</b>${suffix}</p>`),'scavenge'),{type:'scavenge',value:123456,date:'2026-12-02',time:'12:34:56'});
});

test('today score survives an adjacent personal-best paragraph and localized notices',()=>{
 assert.equal(parsePersonalToday(page(score+notice),'scavenge').value,123456);
 assert.equal(parsePersonalToday(page('<p>Mon score du jour : <b>54 321</b></p><p><span>Nouveau record personnel !</span></p>'),'scavenge').value,54321);
 assert.equal(parsePersonalToday(page('<p>今日のスコア： <b>0</b><br><span>自己ベストを更新しました</span></p>'),'scavenge').value,0);
});

test('a labelled personal best cannot stand in for a missing current-day score',()=>{
 for(const label of ['Your personal best','Personal best','My personal record','Record personnel','Persoonlijk record','自己ベスト']){
  const history='<p>'+label+': <b>999.999</b></p>';
  assert.throws(()=>parsePersonalToday(page(history),'scavenge'),/own current-day score/i);
  assert.equal(parsePersonalToday(page(score+history),'scavenge').value,123456);
 }
});

test('today score rejects multiple labeled score candidates before the ranking',()=>{
 for(const content of [score+'<p>Another score: <b>900</b></p>', '<p>My score today: <b>123.456</b> Another score: <b>900</b></p>'])
  assert.throws(()=>parsePersonalToday(page(content),'scavenge'),/own current-day score|ambiguous/i);
});

test('today score never comes from historic rows, notices or an earlier region',()=>{
 const rows='<tr><td>1</td><td>Player</td><td>Tribe</td><td><b>999.999</b></td><td>Yesterday</td></tr>';
 for(const document of [
  page('',{rows}),
  page('<p>That is a new personal best! <b>999.999</b></p>',{rows}),
  page('',{beforeSelect:score,rows}),
  ...['<h2>History</h2>','<table><tr><td>History</td></tr></table>','<form></form>','<select><option>History</option></select>'].map(between=>page(score,{between,rows}))
 ])assert.throws(()=>parsePersonalToday(document,'scavenge'),/own current-day score/);
});

test('malformed own score cannot fall back to a numeric bold in a notice',()=>{
 for(const content of ['<p>My score today: <b>invalid</b><br><span>Personal best <b>999.999</b></span></p>', '<p>My score today: <b>1.2</b></p><p>Personal best <b>999.999</b></p>'])
  assert.throws(()=>parsePersonalToday(page(content),'scavenge'),/score|range/);
});

test('notice layouts preserve category, authentication, server clock and integer validation',()=>{
 const document=()=>page(score+notice);
 const wrong=page(score+notice,{type:'loot_res'});
 const login=document();login.body.insertAdjacentHTML('beforeend','<input type="password">');
 const badDate=document();badDate.querySelector('#serverDate').textContent='31/02/2026';
 const badTime=document();badTime.querySelector('#serverTime').textContent='24:00:00';
 for(const invalid of [wrong,login,badDate,badTime,page('<p>My score today: <b>9007199254740992</b></p>'+notice)])
  assert.throws(()=>parsePersonalToday(invalid,'scavenge'));
});


test('a malformed own score paragraph blocks an earlier labeled personal best',()=>{
 for(const malformed of ['<p>My score today: <span>unavailable</span></p>','<p>My score today: unavailable</p>','<p>My score today: <span>unavailable</span> Personal best: <b>999.999</b></p>'])
  assert.throws(()=>parsePersonalToday(page('<p>Your personal best: <b>999.999</b></p>'+malformed),'scavenge'),/own current-day score|ambiguous/i);
});
