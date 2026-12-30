const requestClock=require('./fixtures/request-clock.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const {loadRankings,parsePage,createRankingCache}=require('../scripts/combined-records.js');
const {mount}=require('./fixtures/isolated-panel.cjs');
const base='https://en999.tribalwars.net/game.php?screen=ranking&mode=in_a_day&type=scavenge';
const parseHTML=html=>new JSDOM(html).window.document;
const tick=()=>new Promise(resolve=>setImmediate(resolve));

function page(offset,ranks,next=null,notice='',type='scavenge') {
    const rows=ranks.map((rank,index)=>{
        const id=offset+index+1;
        return `<tr><td>${rank}</td><td><a href="?screen=info_player&id=${id}">Player ${id}</a></td><td></td><td>100</td><td>yesterday</td></tr>`;
    }).join('');
    const link=next===null?'':`<a href="?screen=ranking&mode=in_a_day&type=${type}&offset=${next}">next</a>`;
    return `<select><option selected value="${type}"></option></select>
        <table id="in_a_day_ranking_table"><tr><th>Rank</th><th>Name</th><th>Tribe</th><th>Score</th><th>Date</th></tr>${rows}${notice}</table>
        <table><tr><td>${link}</td></tr></table>`;
}
function source(scavenge) {
    return async url=>{
        const params=new URL(url).searchParams,type=params.get('type');
        return {ok:true,url,text:()=>type==='scavenge'?scavenge(Number(params.get('offset'))):page(0,[],null,'',type)};
    };
}
function load(scavenge) {
    return loadRankings({url:base,parseHTML,...requestClock(),concurrency:6,fetch:source(scavenge)});
}

test('malformed same-category offsets never turn a forward link into an apparent end',()=>{
    for(const offset of ['2x','-1','','2.0','2&offset=4','9007199254740993']) {
        assert.throws(()=>parsePage(parseHTML(page(0,[1,2],offset)),base,'scavenge'),/offset/i);
    }
    const unrelated=page(0,[1,2],'bad').replace('type=scavenge','type=loot_res');
    assert.equal(parsePage(parseHTML(unrelated),base,'scavenge').next,null);
});

test('only recognized standalone empty notices may end a ranking',()=>{
    const empty='<tr><td colspan="5">No records at this offset</td></tr>';
    const parse=html=>parsePage(parseHTML(html),base,'scavenge');
    assert.equal(parse(page(0,[],25,empty)).empty,true);
    assert.equal(parse(page(0,[],25)).empty,true);
    assert.throws(()=>parse(page(0,[],null,empty.replace('No records at this offset','Service unavailable'))),/ranking row/i);
    assert.throws(()=>parse(page(0,[1],null,empty)),/ranking row/i);
    assert.throws(()=>parse(page(0,[],null,empty.replace('colspan="5"','colspan="3"'))),/ranking row/i);
});

test('numeric rank gaps are rejected even when the page is not ordinal',async()=>{
    for(const ranks of [[3,5],['?',5],[3,2]]) {
        await assert.rejects(load(offset=>offset===0?page(0,[1,2],2):page(offset,ranks)),/rank.*(gap|position)/i);
    }
});

test('unknown ranks, competition ties and dense ties spanning pages remain valid',async()=>{
    for(const ranks of [['?','?','?','?'],[1,2,2,4],[1,1,2,3],[1,2,2,3]]) {
        const rows=await load(offset=>page(offset,ranks.slice(offset,offset+2),offset===0?2:null));
        assert.deepEqual(rows.map(row=>row.id),['1','2','3','4']);
    }
});

// A mechanical link after an empty successor can conceal a gap. Follow it
// once, never publishing records beyond the hole or guessing a new boundary.
function boundaryChain(offset,following,end) {
    if(offset===8)return following;
    if(offset===6)return end;
    return page(offset,[offset+1,offset+2],offset+2);
}
test('records after a linked empty page prevent completion even with ambiguous ranks',async()=>{
    for(const ranks of [[9,9],['?','?'],[8,9],[9,10]]){
        const calls=[];
        await assert.rejects(load(offset=>{
            calls.push(offset);
            return boundaryChain(offset,page(8,ranks),page(6,[],8));
        }),error=>{
            assert.match(error.message,/Incomplete ranking.*category=scavenge.*end offset=6.*offset=8/);
            assert.doesNotMatch(error.message,/Player|village=|https:/);
            return true;
        });
        assert.deepEqual(calls,[0,2,4,6,6,8]);
    }
});
test('a linked empty boundary cannot conceal malformed navigation or ranking responses',async()=>{
    for(const following of [page(8,[9,10],12),page(8,[9,10]).split('<table><tr><td>')[0]]){
        await assert.rejects(load(offset=>boundaryChain(offset,following,page(6,[],8))),/unsupported/i);
    }
});
test('a tied native page needs only one reading to retain both players',async()=>{
    let visits=0;
    const rows=await load(offset=>{
        if(!offset)return page(0,[1,2],2);
        return ++visits===1?page(2,[3,3]):page(2,[3]);
    });
    assert.equal(visits,1);
    assert.deepEqual(rows.map(row=>row.id),['1','2','3','4']);
});
test('a shorter ranking may end at a clamped boundary when every ID is accounted for',async()=>{
    for(const terminal of [[7,8],[7,7],['?','?'],null]){
        const calls=[];
        const end=page(6,terminal||[7,8]);
        const rows=await loadRankings({url:base,...requestClock(),parseHTML,previousCounts:{scavenge:10},fetch:source(offset=>{
            calls.push(offset);
            return boundaryChain(offset,terminal?end:page(0,[1,2],2),end);
        })});
        assert.deepEqual(rows.map(row=>row.id),['1','2','3','4','5','6','7','8']);
        assert.deepEqual(calls,[0,2,4,6,8]);
    }
});

function brokenChain(offset) {
    if(offset===3)return page(3,[],4);
    return page(offset,[offset+1],offset===8?null:offset+1);
}
test('an empty intervening page cannot discard verified records further down the ranking',async()=>{
    await assert.rejects(load(brokenChain),/incomplete|contradict/i);
});

test('a premature terminal page cannot discard later records when the previous ranking was larger',async()=>{
    let checked=false;
    const run=loadRankings({url:base,...requestClock(),parseHTML,previousCounts:{scavenge:9},fetch:source(async offset=>{
        if(offset===3)return page(3,[4]);
        if(offset===4){await tick();checked=true;}
        return brokenChain(offset);
    })});
    await assert.rejects(run,/incomplete|contradict/i);
    assert.ok(checked,'the adjacent boundary was checked before settlement');
});

test('contradictory pagination cannot overwrite the previous complete snapshot',async()=>{
    const dom=new JSDOM('<div id="content_value"></div>',{url:base});
    let writes=0;
    const saved={id:'99',name:'Saved player',rank:1,href:base,scavenge:1,loot:0,total:1,villages:0};
    const cache={read:async()=>({rows:[saved],loadedAt:Date.now()}),write:async()=>{writes++;}};
    try {
        mount(dom.window,cache,options=>loadRankings({...options,...requestClock()}));
        await tick();
        const panel=dom.window.document.getElementById('sg-combined-records');
        for(const chain of [brokenChain,offset=>boundaryChain(offset,page(8,[9,9]),page(6,[],8))]){
            dom.window.fetch=source(chain);
            await panel.querySelector('[data-action="refresh"]').onclick();
            assert.match(panel.querySelector('[role="status"]').textContent,/previous complete snapshot/i);
            assert.match(panel.querySelector('[data-role="ranking-table"]').textContent,/Saved player/);
            assert.equal(writes,0);
        }
    } finally {dom.window.close();}
});

test('partial ranking responses are rejected before reading first or subsequent pages',async()=>{
    for(const [status,headers,at] of [[206,new Headers(),0],[200,new Headers({'Content-Range':'bytes 0-127/400'}),2]]){
        let attempts=0,reads=0,cancels=0;
        const fetch=async url=>{
            const params=new URL(url).searchParams;
            if(params.get('type')!=='scavenge'||Number(params.get('offset'))!==at)return source(()=>page(0,[1,2],2))(url);
            attempts++;
            return {url,ok:true,status,headers,body:{cancel:async()=>{cancels++;}},
                text:async()=>{reads++;return page(at,[]).split('</table>')[0];}};
        };
        await assert.rejects(loadRankings({url:base,parseHTML,...requestClock(),fetch}),/incomplete ranking response/i);
        assert.deepEqual({attempts,reads,cancels},{attempts:1,reads:0,cancels:1});
    }
});

test('hidden rank and score digits are rejected even on detached ranking documents',t=>{
    const {window}=new JSDOM();
    t.after(()=>window.close());
    const parse=html=>parsePage(new window.DOMParser().parseFromString(html,'text/html'),base,'scavenge');
    const original=page(0,[1]);
    for(const html of [
        original.replace('>100<','>12<span hidden>99</span><'),
        '<style>.concealed{display:none}</style>'+original.replace('>100<','>12<span class="concealed">99</span><'),
        page(0,['1<span aria-hidden="true">2</span>']),
        original.replace('<td>1</td>','<td style="visibility:hidden">1</td>'),
        original.replace('<td>100','<td style="display:NONE">100'),
        original.replace('>100<','>1<span style="opacity:0%">00</span><'),
        '<div hidden>'+original+'</div>'
    ])assert.throws(()=>parse(html),/hidden/i);
    const valid=parse(original.replace('>100<','>78<span class="grey">.</span>108<'));
    assert.equal(valid.rows[0].score,78108);
    assert.equal(valid.rows[0].sourceRank,1);
});

test('a live stylesheet can hide a ranking digit or its ancestor',t=>{
    const {window}=new JSDOM('<style>.concealed{display:none}</style>'+page(0,[1]).replace('>100<','>1<span>00</span><'));
    t.after(()=>window.close());
    const {document}=window;
    for(const element of [document.querySelector('span'),document.querySelector('table')]){
        element.className='concealed';
        assert.throws(()=>parsePage(document,base,'scavenge'),/hidden/i);
        element.className='';
        assert.equal(parsePage(document,base,'scavenge').rows[0].score,100);
    }
});

test('partial first pages and hidden digits in subsequent pages preserve the previous saved ranking',async t=>{
    const {window}=new JSDOM('<div id="content_value"></div>',{url:base});
    t.after(()=>window.close());
    window.indexedDB=new IDBFactory();
    const cache=createRankingCache(window);
    const saved={id:'99',name:'Saved player',scavenge:1,loot:0,total:1,villages:0,
        scavengeDate:'today',lootDate:'—',villagesDate:'—'};
    await cache.write(base,[saved],Date.now()-86400000,{complete:true});
    const before=await cache.read(base);
    mount(window,cache,options=>loadRankings({...options,...requestClock()}));
    const panel=window.document.getElementById('sg-combined-records');
    for(let i=0;i<200&&!panel.querySelector('[data-role=ranking-table]');i++)await tick();
    for(const fetch of [
        async url=>({ok:true,status:206,url,text:async()=>page(0,[],null,'',new URL(url).searchParams.get('type')).split('</table>')[0]}),
        source(offset=>offset===0?page(0,[1,2],2):page(2,[3,4]).replace('>100<','>1<span hidden>00</span><'))
    ]){
        window.fetch=fetch;
        await panel.querySelector('[data-action=refresh]').onclick();
        assert.match(panel.querySelector('[role=status]').textContent,/previous complete snapshot/i);
        assert.match(panel.querySelector('[data-role=ranking-table]').textContent,/Saved player/);
        assert.deepEqual(await cache.read(base),before);
    }
});
