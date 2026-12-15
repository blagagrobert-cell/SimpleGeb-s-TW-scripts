const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const source=require('../scripts/combined-records.js');
const base='https://en999.tribalwars.net/game.php?screen=ranking&mode=in_a_day';
const loadedAt=Date.UTC(2026,11,2,12);
function record(id,score){return {id,name:'Player '+id,href:base,classes:[],tribe:{id,name:'Tribe '+id,href:base},score,date:'yesterday'};}

test('numeric ID tie ordering stays consistent in players, tribes and restored snapshots',async()=>{
 const input=['10000000000000000000000000000','10','2','100','1'].map(id=>record(id,100));
 const expected=['1','2','10','100','10000000000000000000000000000'];
 const rows=source.combine(input,[]);
 assert.deepEqual(rows.map(row=>row.id),expected);
 assert.ok(rows.every(row=>row.rank===1));
 assert.deepEqual(source.aggregateTribes(rows).map(row=>[row.id,row.rank]),expected.map(id=>[id,1]));
 const cache=source.createRankingCache({indexedDB:new IDBFactory(),setTimeout,clearTimeout});
 await cache.write(base,rows.slice().reverse(),loadedAt,{complete:true});
 assert.deepEqual((await cache.read(base)).rows.map(row=>[row.id,row.rank]),expected.map(id=>[id,1]));
});

test('percentage rounding, grouping and snapshot tooltip text survive local rerenders',async()=>{
 const rows=source.combine([record('1',1000000),record('2',999999),record('3',1),record('4',0)],[]);
 const dom=new JSDOM('<div id="content_value"></div>',{url:base});
 try{
  source.mount(dom.window,{read:async()=>({rows,loadedAt}),write:async()=>{throw Error('unexpected write');}});
  await new Promise(resolve=>setImmediate(resolve));
  const panel=dom.window.document.getElementById('sg-combined-records');
  const check=()=>{
   const displayed=[...panel.querySelectorAll('tbody tr')];
   for(let i=0;i<rows.length;i++){
    const row=rows[i],percent=row.total===1000000?'100%':Math.min(99.99,row.total/1000000*100).toLocaleString(undefined,{maximumFractionDigits:2})+'%';
    assert.equal(displayed[i].cells[4].textContent,row.total.toLocaleString()+' ('+percent+')');
    assert.equal(displayed[i].cells[5].textContent,'0');
    assert.ok(panel.querySelector('[data-role="snapshot"]').textContent.includes(new Date(loadedAt).toLocaleString()));assert.match(panel.querySelector('[data-role="record-info"]').textContent,/Relative dates/);assert.match(displayed[i].cells[5].querySelector('[data-record-date]').dataset.recordDate,/Date unavailable.*Leader percentage unavailable/);
    assert.match(displayed[i].cells[7].querySelector('[data-record-date]').getAttribute('aria-label'),/yesterday/);
   }
  };
  check();const size=panel.querySelector('[data-field="page-size"]');size.value='50';size.dispatchEvent(new dom.window.Event('change'));check();
 }finally{dom.window.close();}
});
