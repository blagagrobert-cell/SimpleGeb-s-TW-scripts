/* Simple Geb — Combined daily records v0.5.0
 * Script Library review candidate. No third-party requests or automatic game actions.
 * Records may have been achieved on different dates; this is not one day's income.
 */
(function () {
    'use strict';
    const TYPES = ['scavenge', 'loot_res', 'loot_vil'];
    const CATEGORY_NAMES = {scavenge:'scavenging', loot_res:'plundered resources', loot_vil:'villages plundered'};
    const MAX_DISCOVERY_PROBES = 30;
    const MAX_PAGES_PER_CATEGORY = 10000;
    const REQUEST_TIMEOUT_MS = 20000;
    function parseScore(value) {
        const text = value.trim();
        if (!/^(?:\d+|\d{1,3}(?:([.,\s\u00a0\u202f])\d{3})+)$/.test(text)) throw new Error('Invalid resource score.');
        const n = Number(text.replace(/[.,\s\u00a0\u202f]/g, ''));
        if (!Number.isSafeInteger(n) || n < 0) throw new Error('Resource score is outside the supported range.');
        return n;
    }
    function gameURL(base, values) {
        const current = new URL(base);
        const url = new URL('game.php', current);
        for (const key of ['village', 't']) if (current.searchParams.has(key)) url.searchParams.set(key, current.searchParams.get(key));
        for (const [key, value] of Object.entries(values)) url.searchParams.set(key, value);
        return url.href;
    }
    function safeLink(anchor, base, screen) {
        if (!anchor) return null;
        const url = new URL(anchor.getAttribute('href'), base);
        if (url.origin !== new URL(base).origin || !url.pathname.endsWith('/game.php') || url.searchParams.get('screen') !== screen || !/^\d+$/.test(url.searchParams.get('id') || '')) throw new Error('Unexpected ranking link.');
        const classes = screen === 'info_player' ? [...anchor.classList].filter(name => /^(?:cosmetic-name|cosmetic-name-animated|cosmetic-name-(?:pink|green|turquoise|blue|red|purple|brown))$/.test(name)) : [];
        return {id: url.searchParams.get('id'), name: anchor.textContent.trim(), classes, href: gameURL(base, {screen, id: url.searchParams.get('id')})};
    }
    function parsePage(document, base, type, probe = false, pageSize = null) {
        if (document.querySelector('#bot_check, #bot_protection, .g-recaptcha, iframe[src*="captcha"], #login_form, input[type="password"], .error_box')) throw new Error('Game returned a login, verification or error page. Stop and check the game.');
        const select = [...document.querySelectorAll('select')].find(el => el.querySelector('option[value="scavenge"], option[value="loot_res"], option[value="loot_vil"]'));
        // Observable category failures must stay fatal even when a probe has no table.
        if (select && !select.querySelector(`option[value="${type}"]`)) throw new Error(`${CATEGORY_NAMES[type]} ranking is unavailable on this world.`);
        if (select && select.value !== type) throw new Error('Ranking response displays a different category.');
        const table = document.querySelector('#in_a_day_ranking_table');
        if (!table || table.querySelectorAll('tr:first-child th').length !== 5) {
            const error=new Error('Unsupported or unavailable ranking layout.');error.code='UNSUPPORTED_RANKING_LAYOUT';throw error;
        }
        if (!select) throw new Error(`${CATEGORY_NAMES[type]} ranking is unavailable on this world.`);
        const rows = [];
        for (const tr of table.querySelectorAll('tr')) {
            if (tr.querySelector('th')) continue;
            const cells = [...tr.children];
            // Some worlds display a single informational row for an empty ranking.
            if (cells.length === 1 && cells[0].hasAttribute('colspan')) continue;
            if (cells.length !== 5) throw new Error('Unsupported ranking row.');
            const player = safeLink(cells[1].querySelector('a[href]'), base, 'info_player');
            if (!player || !player.name) throw new Error('Missing ranking player.');
            const tribe = safeLink(cells[2].querySelector('a[href]'), base, 'info_ally');
            const date = cells[4].textContent.trim();
            if (!date) throw new Error('Missing record date.');
            const rankText=cells[0].textContent.trim();
            let sourceRank=null;
            try {sourceRank=parseScore(rankText);} catch (_) { /* Invalid ordinal evidence leaves count discovery unknown. */ }
            rows.push({...player, tribe, score: parseScore(cells[3].textContent), date, sourceRank});
        }
        const offset = Number(new URL(base).searchParams.get('offset') || 0);
        // A validated empty category table is a boundary even when the game retains mechanical next links.
        if(!rows.length) return {rows,ordinal:false,actualOffset:null,next:null,empty:true};
        const ordinal = rows.length > 0 && rows.every((row,i)=>row.sourceRank !== null && row.sourceRank === rows[0].sourceRank+i) && rows[0].sourceRank > 0;
        const actualOffset = ordinal ? rows[0].sourceRank-1 : null;
        const navigationOffset = probe && actualOffset !== null ? actualOffset : offset;
        const candidates = [];
        // Native pagination is the table immediately after the ranking, not page actions or quickbar links.
        const navigation = table.nextElementSibling;
        if(navigation?.tagName !== 'TABLE' || navigation.querySelector('form,input,select,textarea,button')) {
            const error=new Error('Unsupported or unavailable ranking navigation layout.');error.code='UNSUPPORTED_RANKING_LAYOUT';throw error;
        }
        const links = navigation.querySelectorAll('a[href]');
        for (const a of links) {
            const href = a.getAttribute('href');
            const u = new URL(href, base);
            if (u.origin !== new URL(base).origin || !u.pathname.endsWith('/game.php') || u.searchParams.get('screen') !== 'ranking' || u.searchParams.get('mode') !== 'in_a_day' || u.searchParams.get('type') !== type) continue;
            const raw = u.searchParams.get('offset');
            if (raw !== null && Number(raw) === offset) continue;
            if (raw && /^\d+$/.test(raw) && Number(raw) > navigationOffset) candidates.push(Number(raw));
        }
        const nextOffset = candidates.length ? Math.min(...candidates) : null;
        const step=pageSize === null ? rows.length : pageSize;
        if (nextOffset !== null && (rows.length>step || nextOffset !== navigationOffset + step)) {
            const error=new Error(`Unsupported pagination gap [category=${type}; phase=${probe ? 'count-probe' : 'ranking-page'}; requested offset=${offset}; returned offset=${actualOffset === null ? 'unknown' : actualOffset}; rows=${rows.length}; next offset=${nextOffset}]; no complete ranking can be produced.`);
            error.code='UNSUPPORTED_RANKING_PAGINATION';throw error;
        }
        return {rows, ordinal, actualOffset, next: nextOffset === null ? null : gameURL(base, {screen:'ranking', mode:'in_a_day', type, offset:nextOffset})};
    }
    function combine(scavenge, loot, villages = []) {
        const records = new Map();
        for (const [list, key] of [[scavenge, 'scavenge'], [loot, 'loot']]) for (const row of list) {
            const record = records.get(row.id) || {...row, scavenge:0, loot:0, scavengeDate:'—', lootDate:'—'};
            record[key] = row.score; record[key + 'Date'] = row.date;
            records.set(row.id, record);
        }
        const villageRecords = new Map(villages.map(row=>[row.id,row]));
        const result = [...records.values()].map(row => {
            const village = villageRecords.get(row.id);
            row.villages = village ? village.score : 0;
            row.villagesDate = village ? village.date : '—';
            const total = row.scavenge + row.loot;
            if (!Number.isSafeInteger(total)) throw new Error('Combined total exceeds the supported range.');
            return {...row, total};
        }).sort((a,b) => b.total - a.total || a.id.localeCompare(b.id, 'en', {numeric:true}));
        result.forEach((row,i) => { row.rank = i && row.total === result[i-1].total ? result[i-1].rank : i+1; });
        return result;
    }
    function aggregateTribes(rows) {
        const tribes = new Map();
        for (const row of rows) {
            if (!row.tribe || !row.tribe.id || String(row.tribe.id) === '0') continue;
            const id = String(row.tribe.id);
            const tribe = tribes.get(id) || {...row.tribe, id, scavenge:0, loot:0, total:0, villages:0, members:0};
            for (const key of ['scavenge','loot','total','villages']) {
                const value = row[key];
                if (!Number.isSafeInteger(value) || value < 0 || !Number.isSafeInteger(tribe[key] + value)) throw new Error('Tribe record sum exceeds the supported safe integer range.');
                tribe[key] += value;
            }
            tribe.members++;
            tribes.set(id, tribe);
        }
        const result = [...tribes.values()].sort((a,b) => b.total - a.total || a.id.localeCompare(b.id, 'en', {numeric:true}));
        result.forEach((row,i) => {row.rank = i && row.total === result[i-1].total ? result[i-1].rank : i+1;});
        return result;
    }
    function aborted(signal) { if (signal && signal.aborted) throw new Error('Loading cancelled.'); }
    function pause(ms, signal) {
        return new Promise((resolve,reject) => {
            aborted(signal);
            const finish = () => { if (signal) signal.removeEventListener('abort', cancel); resolve(); };
            const timer = setTimeout(finish, ms);
            const cancel = () => { clearTimeout(timer); reject(new Error('Loading cancelled.')); };
            if (signal) signal.addEventListener('abort', cancel, {once:true});
        });
    }
    async function loadRankings(options) {
        const {url, fetch: fetchPage, parseHTML, signal, onProgress = () => {}, delay = 300, clock = () => performance.now(), wait = pause} = options;
        let requests=0, overallPages=0, lastStartedAt=null;
        const states=TYPES.map(type=>({type,cache:new Map(),total:null,probes:0,pageSize:null,discoveryReason:null}));
        const overallTotal=()=>states.every(state=>state.total !== null) ? states.reduce((sum,state)=>sum+state.total,0) : null;
        const emit=(state,phase,pages=0,players=0)=>onProgress({phase,type:state.type,pages,totalPages:state.total,overallPages,overallTotalPages:overallTotal(),players,requests,discoveryReason:state.discoveryReason,unknownReasons:states.filter(item=>item.total === null && item.discoveryReason).map(item=>({type:item.type,...item.discoveryReason}))});
        const pageURL=(type,offset)=>gameURL(url,{screen:'ranking',mode:'in_a_day',type,offset});
        // Every probe and collection request shares the same spacing, timeout and cancellation.
        async function request(state,offset,probe=false) {
            aborted(signal);
            if(state.cache.has(offset)) return state.cache.get(offset);
            // Response and parsing time count toward the minimum start-to-start interval.
            while(lastStartedAt !== null) {
                const remaining=delay-(clock()-lastStartedAt);
                if(remaining<=0) break;
                await wait(remaining,signal);
                aborted(signal);
            }
            aborted(signal);
            const controller=new AbortController(),cancel=()=>controller.abort();
            if(signal) signal.addEventListener('abort',cancel,{once:true});
            const timeout=setTimeout(cancel,REQUEST_TIMEOUT_MS);
            const next=pageURL(state.type,offset);
            let html;
            try {
                lastStartedAt=clock();
                requests++;
                const response=await fetchPage(next,{credentials:'same-origin',signal:controller.signal,redirect:'error'});
                if(!response.ok) throw new Error(`Ranking request failed (${response.status}).`);
                if(response.url && new URL(response.url).origin !== new URL(url).origin) throw new Error('Unexpected ranking redirect.');
                html=await response.text();
            } finally {
                clearTimeout(timeout);
                if(signal) signal.removeEventListener('abort',cancel);
            }
            aborted(signal);
            let parsed;
            try {parsed=parsePage(parseHTML(html),next,state.type,probe,state.pageSize);}
            catch(error) {
                if(error.code === 'UNSUPPORTED_RANKING_LAYOUT') error.message += ` [category=${state.type}; phase=${probe ? 'count-probe' : 'ranking-page'}; requested offset=${offset}]`;
                // Optional count probes may encounter unsupported navigation beyond the real list.
                // Keep the denominator unknown; ordinary collection errors remain fatal.
                if(probe && ['UNSUPPORTED_RANKING_LAYOUT','UNSUPPORTED_RANKING_PAGINATION'].includes(error.code)) return {unsupported:true,reason:error.code};
                throw error;
            }
            // Never cache a clamped/ignored-offset response under the requested offset.
            if(!probe || parsed.empty || parsed.ordinal && parsed.actualOffset === offset) state.cache.set(offset,parsed);
            return parsed;
        }
        async function discover(state) {
            emit(state,'discover');
            const first=await request(state,0);
            const size=first.rows.length;
            state.pageSize=size || null;
            const unknown=(code,offset)=>{state.discoveryReason={code,offset};return {unknown:true};};
            const total=value=>{state.total=value;state.discoveryReason=null;};
            if(!first.next) {total(1);emit(state,'discover');return;}
            if(!first.ordinal) {unknown('non-ordinal-ranks',0);return;}
            if(!size || first.actualOffset !== 0 || Number(new URL(first.next).searchParams.get('offset')) !== size) {unknown('unsupported-first-page',0);return;}
            let lower=0,upper=null,index=1;
            async function probe(page) {
                const offset=page*size;
                if(state.probes>=MAX_DISCOVERY_PROBES) return unknown('probe-limit',offset);
                state.probes++;emit(state,'discover');
                const parsed=await request(state,offset,true);
                if(parsed.unsupported) return unknown(parsed.reason === 'UNSUPPORTED_RANKING_PAGINATION' ? 'unsupported-pagination' : 'unsupported-layout',offset);
                if(parsed.empty) return {empty:true};
                if(!parsed.ordinal) return unknown('non-ordinal-ranks',offset);
                if(parsed.rows.length>size) return unknown('changed-page-size',offset);
                if(parsed.actualOffset === offset) {
                    if(!parsed.next) return {terminal:page+1};
                    // A short occupied page can also retain a mechanical next link; verify its empty successor.
                    return {present:true};
                }
                // A terminal clamp is useful only after confirming that page directly.
                if(parsed.actualOffset<offset && parsed.actualOffset%size===0 && !parsed.next) {
                    if(state.probes>=MAX_DISCOVERY_PROBES) return unknown('probe-limit',offset);
                    state.probes++;
                    const verified=await request(state,parsed.actualOffset,true);
                    if(!verified.unsupported && verified.ordinal && verified.actualOffset===parsed.actualOffset && !verified.next && verified.rows.length===parsed.rows.length && verified.rows.every((row,i)=>row.id===parsed.rows[i].id)) return {terminal:parsed.actualOffset/size+1};
                }
                return unknown('unverified-offset',offset);
            }
            while(state.probes<MAX_DISCOVERY_PROBES) {
                const found=await probe(index);
                if(found.unknown) return;
                if(found.terminal) {total(found.terminal);return;}
                if(found.empty) {upper=index;break;}
                lower=index;
                if(index===MAX_PAGES_PER_CATEGORY-1) {unknown('page-limit',index*size);return;}
                index=Math.min(index*2,MAX_PAGES_PER_CATEGORY-1);
            }
            while(upper !== null && upper-lower>1 && state.probes<MAX_DISCOVERY_PROBES) {
                const middle=Math.floor((lower+upper)/2),found=await probe(middle);
                if(found.unknown) return;
                if(found.terminal) {total(found.terminal);return;}
                if(found.empty) upper=middle;else lower=middle;
            }
            if(upper !== null && upper-lower===1) total(upper);
            else unknown('probe-limit',index*size);
        }
        // Discover all three denominators before collection so overall progress is meaningful.
        for(const state of states) await discover(state);
        const lists=[];
        for(const state of states) {
            const rows=[],players=new Set(),visited=new Set();
            let next=pageURL(state.type,0),pages=0,previousShort=false;
            while(next) {
                aborted(signal);
                if(visited.has(next) || visited.size>=MAX_PAGES_PER_CATEGORY) throw new Error('Repeated or excessive ranking pages.');
                visited.add(next);
                const offset=Number(new URL(next).searchParams.get('offset'));
                const parsed=await request(state,offset);
                // Empty boundary probes are not extra loaded record pages.
                if(parsed.empty && pages>0) {state.total=pages;state.discoveryReason=null;emit(state,'load',pages,rows.length);break;}
                if(previousShort && !parsed.empty) throw new Error(`Incomplete source page followed by records [category=${state.type}; phase=ranking-page; offset=${offset}]; no complete ranking can be produced.`);
                for(const row of parsed.rows) {
                    if(players.has(row.id)) throw new Error('Repeated player across ranking pages; reload once the rankings settle.');
                    players.add(row.id);rows.push(row);
                }
                if(!parsed.rows.length && parsed.next) throw new Error('Empty page with more ranking pages.');
                next=parsed.next;
                // Reuse a verified empty boundary instead of following a mechanical next link into it.
                if(next && state.cache.get(Number(new URL(next).searchParams.get('offset')))?.empty) next=null;
                previousShort=Boolean(next && state.pageSize !== null && parsed.rows.length<state.pageSize);
                pages++;overallPages++;
                // Follow native navigation even when the discovered boundary has changed.
                if(!next) {state.total=pages;state.discoveryReason=null;}
                else if(state.total !== null && pages>=state.total) state.total=null;
                emit(state,'load',pages,rows.length);
            }
            lists.push(rows);
        }
        return combine(...lists);
    }
    function formatDuration(milliseconds) {
        const seconds=Math.round(Math.max(0,milliseconds)/100)/10;
        const minutes=Math.floor(seconds/60);
        return minutes ? `${minutes}m ${(seconds-minutes*60).toFixed(1)}s` : `${seconds.toFixed(1)}s`;
    }
    function mount(window) {
        const document = window.document;
        const existing = document.getElementById('sg-combined-records');
        if (existing) { existing.scrollIntoView?.(); return; }
        const panel = document.createElement('section'); panel.id = 'sg-combined-records'; panel.className = 'vis';
        panel.style.cssText = 'padding:12px;margin:12px 0;overflow-x:auto;';
        const add = (tag,text,parent=panel) => { const el=document.createElement(tag); if (text !== undefined) el.textContent=text; if (tag === 'td') el.className='lit-item'; if (tag === 'button') el.className='btn'; parent.append(el); return el; };
        add('h2','Combined daily records');
        add('p','Best scavenging day + best plundering day. These records may be from different dates. Only players with at least one listed record are included.');
        const status=add('p','Ready. Load all three full rankings to calculate totals and village records.'); status.setAttribute('role','status'); status.setAttribute('aria-live','polite');
        const actions=add('div');actions.dataset.role='actions';actions.style.cssText='display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px;';
        const buttons=add('div',undefined,actions);buttons.style.cssText='display:flex;align-items:center;gap:4px;';
        const load=add('button','Load rankings',buttons); load.dataset.action='load'; load.type='button';
        const cancel=add('button','Cancel',buttons); cancel.dataset.action='cancel'; cancel.type='button'; cancel.disabled=true;
        const close=add('button','Close',buttons); close.dataset.action='close'; close.type='button';
        const viewLabel=add('label','View ',actions),view=add('select',undefined,viewLabel);view.dataset.field='view';view.name='sg-record-view';view.disabled=true;
        for(const [value,title] of [['players','Individual players'],['tribes','Per tribe']]) {const option=add('option',title,view);option.value=value;}
        const output=add('div'); let controller=null,ticker=null;
        const clearTicker=()=>{if(ticker !== null){window.clearInterval(ticker);ticker=null;}};
        const stop=()=>{clearTicker();controller?.abort();}; cancel.onclick=stop; close.onclick=()=>{stop();panel.remove();};
        load.onclick=async()=>{
            output.replaceChildren();load.disabled=true;cancel.disabled=false;view.value='players';view.disabled=true;view.onchange=null;controller=new AbortController();
            const runController=controller,startedAt=window.performance.now();
            const elapsed=()=>formatDuration(window.performance.now()-startedAt);
            let progressText='Starting ranking load.';
            const updateStatus=()=>{if(panel.isConnected && controller===runController && !runController.signal.aborted) status.textContent=`${progressText} Elapsed: ${elapsed()}.`;};
            clearTicker();ticker=window.setInterval(updateStatus,1000);updateStatus();
            try {
                const current=new URL(window.location.href);
                if (current.pathname !== '/game.php' || current.searchParams.get('screen') !== 'ranking' || current.searchParams.get('mode') !== 'in_a_day') throw new Error('Open Rankings → In a day before running this script.');
                const rows=await loadRankings({url:current.href, fetch:window.fetch.bind(window), parseHTML:html=>new window.DOMParser().parseFromString(html,'text/html'), signal:controller.signal,
                    onProgress:p=>{
                        if(p.phase === 'discover') progressText=`Discovering page totals: ${CATEGORY_NAMES[p.type]}; ${p.requests} requests made.`;
                        else {
                            const reason=p.unknownReasons.length ? ` Totals unavailable: ${p.unknownReasons.map(item=>`${CATEGORY_NAMES[item.type]} (${item.code} at offset ${item.offset})`).join('; ')}.` : '';
                            progressText=`Loading ${CATEGORY_NAMES[p.type]}: ${p.pages} of ${p.totalPages === null ? 'unknown' : p.totalPages} pages; overall ${p.overallPages} of ${p.overallTotalPages === null ? 'unknown' : p.overallTotalPages} pages; ${p.players} records in this category.${reason}`;
                        }
                        updateStatus();
                    }});
                aborted(runController.signal);
                if(!panel.isConnected) return;
                let page=0, pageSize=25, viewName='players';
                const viewer=window.game_data?.player;
                const datasets={players:rows, tribes:aggregateTribes(rows)};
                const unaffiliated=rows.length-datasets.tribes.reduce((sum,row)=>sum+row.members,0);
                // Each view compares with its own complete dataset, never its visible page.
                const maxima={};
                for(const name of ['players','tribes']) maxima[name]=datasets[name].reduce((max,row)=>({scavenge:Math.max(max.scavenge,row.scavenge),loot:Math.max(max.loot,row.loot),total:Math.max(max.total,row.total)}),{scavenge:0,loot:0,total:0});
                const withPercentage=(value,maximum)=>{
                    const percent=maximum === 0 ? '—' : value === maximum ? '100%' : `${Math.min(99.99,value/maximum*100).toLocaleString(undefined,{maximumFractionDigits:2})}%`;
                    return `${value.toLocaleString()} (${percent})`;
                };
                const render=()=>{
                    output.replaceChildren();
                    const isTribe=viewName === 'tribes', entries=datasets[viewName], max=maxima[viewName];
                    const viewerId=isTribe ? viewer?.ally : viewer?.id;
                    const viewerIndex=viewerId == null || String(viewerId) === '0' ? -1 : entries.findIndex(row=>row.id === String(viewerId));
                    const pages=Math.max(1,Math.ceil(entries.length/pageSize));
                    view.value=viewName;view.onchange=()=>{if(datasets[view.value]){viewName=view.value;page=0;render();}};
                    if(isTribe) {
                        add('p',"Tribe totals sum listed members' personal daily records, potentially from different dates. Players listed counts resource-record contributors, not the full tribe roster.",output);
                        add('p',`${unaffiliated} player${unaffiliated === 1 ? '' : 's'} without a tribe excluded from the tribe ranking.`,output);
                    }
                    const controls=add('div',undefined,output);controls.dataset.role='pagination';
                    const table=add('table',undefined,output); table.className='vis'; table.style.width='100%';
                    const head=add('thead',undefined,table), hr=add('tr',undefined,head);
                    const headers=isTribe ? ['Rank','Tribe','Combined total','Plundered record','Villages plundered','Scavenged record','Players listed'] : ['Rank','Player','Tribe','Combined total','Plundered record','Villages plundered','Resource date','Scavenged record','Date'];
                    for (const title of headers) add('th',title,hr);
                    const body=add('tbody',undefined,table);
                    let selfRow=null;
                    const link=(cell,record)=>{
                        cell.classList.add('nowrap');
                        if(record?.href){const a=add('a',record.name,cell);a.href=record.href;a.classList.add(...(record.classes || []));}
                        else cell.textContent='—';
                    };
                    for(const row of entries.slice(page*pageSize,(page+1)*pageSize)) {
                        const tr=add('tr',undefined,body);
                        if(isTribe && viewer?.ally && String(viewer.ally) !== '0' && row.id === String(viewer.ally)) {tr.className='lit2';tr.title='Your tribe';tr.tabIndex=-1;selfRow=tr;}
                        else if(!isTribe && viewer && row.id === String(viewer.id)) {tr.className='lit';tr.title='Your player';tr.tabIndex=-1;selfRow=tr;}
                        else if(!isTribe && viewer?.ally && String(viewer.ally) !== '0' && row.tribe?.id === String(viewer.ally)) {tr.className='lit2';tr.title='Your tribe';}
                        add('td',String(row.rank),tr);link(add('td',undefined,tr),row);
                        if(!isTribe) link(add('td',undefined,tr),row.tribe);
                        const total=add('td',undefined,tr);total.classList.add('nowrap');add('strong',withPercentage(row.total,max.total),total);
                        const plunder=add('td',undefined,tr);plunder.classList.add('nowrap');
                        const villageDetail=isTribe ? `Sum of listed members' separate best daily villages plundered records: ${row.villages.toLocaleString()}. These records may come from different dates; there is no single tribe record date.` : `Best daily villages plundered record: ${row.villages.toLocaleString()}; date: ${row.villagesDate}. This record may be from a different day than the resource record.`;
                        plunder.textContent=withPercentage(row.loot,max.loot);
                        const villageCount=add('td',row.villages.toLocaleString(),tr);villageCount.classList.add('nowrap');villageCount.title=villageDetail;villageCount.setAttribute('aria-label',villageDetail);
                        if(!isTribe) add('td',row.lootDate,tr);
                        add('td',withPercentage(row.scavenge,max.scavenge),tr).classList.add('nowrap');
                        add('td',isTribe ? String(row.members) : row.scavengeDate,tr);
                    }
                    const prev=add('button','Previous',controls);prev.type='button';prev.dataset.action='previous';prev.disabled=page===0;prev.onclick=()=>{page--;render();};
                    add('span',` Page ${page+1} of ${pages} `,controls);
                    const next=add('button','Next',controls);next.type='button';next.dataset.action='next';next.disabled=page+1>=pages;next.onclick=()=>{page++;render();};
                    const sizeLabel=add('label',isTribe ? ' Tribes per page ' : ' Players per page ',controls),size=add('select',undefined,sizeLabel);size.dataset.field='page-size';size.name='sg-page-size';
                    for(const count of [25,50,100,250]) {const option=add('option',String(count),size);option.value=String(count);}
                    size.value=String(pageSize);size.onchange=()=>{const value=Number(size.value);if([25,50,100,250].includes(value)){pageSize=value;page=0;render();}};
                    const jump=add('form',undefined,controls);jump.style.display='inline-block';jump.autocomplete='off';
                    const jumpLabel=add('label',' Go to page ',jump),input=add('input',undefined,jumpLabel);
                    input.type='number';input.min='1';input.max=String(pages);input.step='1';input.value=String(page+1);input.dataset.field='page-number';input.name='sg-page-number';input.autocomplete='off';input.style.width='5em';
                    const go=add('button','Go',jump);go.type='submit';go.dataset.action='go';
                    const self=add('button',isTribe ? 'Go to your tribe' : 'Go to yourself',controls);self.type='button';self.dataset.action='self';self.style.marginLeft='4px';self.disabled=viewerIndex<0;
                    if(self.disabled) self.title=isTribe ? (!viewer?.ally || String(viewer.ally) === '0' ? 'Current tribe identity is unavailable.' : 'Your tribe is not listed in these records.') : (viewer?.id == null ? 'Current player identity is unavailable.' : 'Your player is not listed in these records.');
                    self.onclick=()=>{
                        if(viewerIndex<0) return;
                        page=Math.floor(viewerIndex/pageSize);
                        const row=render();
                        row?.scrollIntoView?.({block:'center',behavior:'smooth'});
                        row?.focus({preventScroll:true});
                    };
                    const error=add('span','',controls);error.dataset.role='page-error';error.setAttribute('role','alert');
                    const navigate=()=>{
                        const value=Number(input.value);
                        if(!input.value.trim() || !Number.isInteger(value) || value<1 || value>pages) {error.textContent=` Enter a whole page number between 1 and ${pages}.`;return;}
                        page=value-1;render();
                    };
                    jump.noValidate=true;jump.onsubmit=event=>{event.preventDefault();navigate();};
                    return selfRow;
                }; render();view.disabled=false;
                clearTicker();
                status.textContent=`Complete: ${rows.length} players. Loaded in ${elapsed()} (${new Date().toLocaleString()}). Records can change while loading; this is not an atomic snapshot.`;
            } catch(error) {
                clearTicker();
                if(panel.isConnected) status.textContent=runController.signal.aborted ? `Cancelled after ${elapsed()}. No ranking produced.` : `No ranking produced after ${elapsed()}: ${error.message}`;
            }
            finally { clearTicker();load.disabled=false;cancel.disabled=true;controller=null; }
        };
        (document.getElementById('content_value') || document.body).prepend(panel);
    }
    if (typeof module !== 'undefined' && module.exports) module.exports = {parseScore, gameURL, parsePage, combine, aggregateTribes, loadRankings, mount};
    else mount(window);
}());
