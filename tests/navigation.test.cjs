const {test}=require('node:test');
const assert=require('node:assert/strict');
const {mount}=require('../scripts/combined-records.js');

test('launch from another game screen redirects before panel, cache or ranking work',()=>{
 for(const origin of ['https://en158.tribalwars.net','https://nl99.tribalwars.nl']){
  for(const query of ['screen=overview','screen=map&mode=player','screen=ranking&mode=player']){
   const destinations=[];
   const window={location:{href:`${origin}/game.php?village=88&t=123&${query}&offset=500#old`,assign:url=>destinations.push(url)},document:new Proxy({}, {get(){throw Error('UI must not initialize before redirect');}})};
   mount(window,{read(){throw Error('cache must not read');}},()=>{throw Error('rankings must not load');});
   assert.deepEqual(destinations,[`${origin}/game.php?village=88&t=123&screen=ranking&mode=in_a_day&type=scavenge`]);
  }
 }
});

test('an in-a-day screen keeps its current category and page without redirecting',()=>{
 for(const type of ['scavenge','loot_res','loot_vil']){
  let focused=0;
  const window={location:{href:`https://en158.tribalwars.net/game.php?screen=ranking&mode=in_a_day&type=${type}&offset=25`,assign(){throw Error('unexpected redirect');}},document:{getElementById(){return {scrollIntoView(){focused++;}};}}};
  mount(window);
  assert.equal(focused,1);
 }
});

test('redirect does not invent village or sitter parameters',()=>{
 let destination;
 mount({location:{href:'https://en159.tribalwars.net/game.php?screen=settings',assign:url=>destination=url},document:{}});
 assert.equal(destination,'https://en159.tribalwars.net/game.php?screen=ranking&mode=in_a_day&type=scavenge');
});

test('non-game pages are never redirected',()=>{
 let focused=0;
 mount({location:{href:'https://www.tribalwars.net/en-dk/page/login',assign(){throw Error('unexpected redirect');}},document:{getElementById(){return {scrollIntoView(){focused++;}};}}});
 assert.equal(focused,1);
});
