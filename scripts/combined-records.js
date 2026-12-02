/* Simple Geb — Combined daily records v0.8.3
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
    const numericIDs=new Intl.Collator('en',{numeric:true});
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
        }).sort((a,b) => b.total - a.total || numericIDs.compare(a.id,b.id));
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
        const result = [...tribes.values()].sort((a,b) => b.total - a.total || numericIDs.compare(a.id,b.id));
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
        const {url, fetch: fetchPage, parseHTML, signal, onProgress = () => {}, onPreview, onMetrics, includeVillages = true, concurrency = 3, delay = 300, clock = () => performance.now(), wait = pause} = options;
        if(!Number.isInteger(concurrency) || concurrency<1) throw new Error('Invalid ranking concurrency.');
        const startedAt=clock();
        let responseMs=0,parseMs=0,mergeMs=0,previews=0,inFlight=0,maxInFlight=0;
        const controller=new AbortController(),runSignal=controller.signal;
        let failure=null;
        const stop=error=>{if(!failure) failure=error;controller.abort();};
        const cancel=()=>stop(new Error('Loading cancelled.'));
        if(signal) signal.addEventListener('abort',cancel,{once:true});
        if(signal?.aborted) cancel();
        let requests=0, overallPages=0, lastStartedAt=null, lastPreviewAt=null, lastPreviewPages=0;
        const states=TYPES.filter(type=>includeVillages || type!=='loot_vil').map(type=>({type,cache:new Map(),total:null,probes:0,pageSize:null,discoveryReason:null,previewRows:new Map(),done:false,pages:0}));
        const overallTotal=()=>states.every(state=>state.total !== null) ? states.reduce((sum,state)=>sum+state.total,0) : null;
        const emit=(state,phase,pages=0,players=0)=>onProgress({phase,type:state.type,pages,totalPages:state.total,overallPages,overallTotalPages:overallTotal(),players,requests,discoveryReason:state.discoveryReason,categoryProgress:states.map(item=>({type:item.type,pages:item.pages,total:item.total,done:item.done})),unknownReasons:states.filter(item=>item.total === null && item.discoveryReason).map(item=>({type:item.type,...item.discoveryReason}))});
        // Preview rows are separate from traversal duplicate checks and are never definitive results.
        function emitPreview(force=false) {
            if(typeof onPreview !== 'function' || states.every(state=>state.done)) return;
            aborted(runSignal);
            const now=clock();
            if(!force && (overallPages-lastPreviewPages<10 || lastPreviewAt !== null && now-lastPreviewAt<1000)) return;
            const mergeStarted=clock();let rows;
            try {
                rows=combine(...TYPES.map(type=>[...(states.find(state=>state.type===type)?.previewRows.values() || [])]));
                for(const row of rows) {
                    const known=TYPES.map(type=>{const state=states.find(item=>item.type===type);return Boolean(state && (state.done || state.previewRows.has(row.id)));});
                    row.pending={scavenge:!known[0],loot:!known[1],villages:!known[2],total:!known[0] || !known[1]};
                }
            } finally {mergeMs+=clock()-mergeStarted;}
            lastPreviewAt=now;lastPreviewPages=overallPages;
            previews++;
            onPreview({rows,complete:false,includeVillages,completedSources:Object.fromEntries(TYPES.map(type=>[type,states.find(state=>state.type===type)?.done || false])),loadedPages:overallPages,totalPages:overallTotal()});
        }
        const pageURL=(type,offset)=>gameURL(url,{screen:'ranking',mode:'in_a_day',type,offset});
        // A single gate owns the clock check AND actual fetch invocation, across all workers.
        // It releases after starting a fetch, allowing response latency to overlap safely.
        const startQueue=[];let starting=false;
        function scheduleStart(start) {
            return new Promise((resolve,reject)=>{startQueue.push({start,resolve,reject});pump();});
        }
        function pump() {
            if(starting || !startQueue.length) return;
            starting=true;
            const entry=startQueue.shift();
            async function invoke() {
                aborted(runSignal);
                while(lastStartedAt !== null) {
                    const remaining=delay-(clock()-lastStartedAt);
                    if(remaining<=0) break;
                    await wait(remaining,runSignal);
                    aborted(runSignal);
                }
                aborted(runSignal);
                entry.start();
            }
            invoke().then(entry.resolve,error=>{stop(error);entry.reject(error);}).finally(()=>{starting=false;pump();});
        }
        async function phase(work) {
            let index=0;
            const worker=async()=>{
                while(index<states.length) {
                    try {aborted(runSignal);await work(states[index++]);}
                    catch(error) {stop(error);throw error;}
                }
            };
            await Promise.allSettled(Array.from({length:Math.min(concurrency,3,states.length)},()=>worker()));
            if(failure) throw failure;
        }
        // Every probe and collection request shares the same spacing, timeout and cancellation.
        async function request(state,offset,probe=false) {
            aborted(runSignal);
            if(state.cache.has(offset)) return state.cache.get(offset);
            const next=pageURL(state.type,offset);
            let html,requestController,timeout,responsePromise,responseStarted=null;
            const cancelRequest=()=>requestController.abort();
            try {
                await scheduleStart(()=>{
                    requestController=new AbortController();
                    runSignal.addEventListener('abort',cancelRequest,{once:true});
                    timeout=setTimeout(cancelRequest,REQUEST_TIMEOUT_MS);
                    lastStartedAt=clock();requests++;
                    responseStarted=lastStartedAt;inFlight++;maxInFlight=Math.max(maxInFlight,inFlight);
                    responsePromise=Promise.resolve(fetchPage(next,{credentials:'same-origin',signal:requestController.signal,redirect:'error'}));
                    responsePromise.catch(stop);
                });
                const response=await responsePromise;
                if(!response.ok) throw new Error(`Ranking request failed (${response.status}).`);
                if(response.url && new URL(response.url).origin !== new URL(url).origin) throw new Error('Unexpected ranking redirect.');
                html=await response.text();
            } catch(error) {stop(error);throw error;}
            finally {
                clearTimeout(timeout);
                runSignal.removeEventListener('abort',cancelRequest);
                if(responseStarted !== null){responseMs+=clock()-responseStarted;inFlight--;}
            }
            aborted(runSignal);
            let parsed;const parseStarted=clock();
            try {parsed=parsePage(parseHTML(html),next,state.type,probe,state.pageSize);}
            catch(error) {
                if(error.code === 'UNSUPPORTED_RANKING_LAYOUT') error.message += ` [category=${state.type}; phase=${probe ? 'count-probe' : 'ranking-page'}; requested offset=${offset}]`;
                // Optional count probes may encounter unsupported navigation beyond the real list.
                // Keep the denominator unknown; ordinary collection errors remain fatal.
                if(probe && ['UNSUPPORTED_RANKING_LAYOUT','UNSUPPORTED_RANKING_PAGINATION'].includes(error.code)) return {unsupported:true,reason:error.code};
                throw error;
            } finally {parseMs+=clock()-parseStarted;}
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
        try {
            // A first-load preview can show known records before count discovery finishes.
            if(typeof onPreview === 'function') {
                await phase(async state=>{
                    const first=await request(state,0);
                    for(const row of first.rows) state.previewRows.set(row.id,row);
                });
                emitPreview(true);
            }
            // Discover selected denominators together, then traverse each source sequentially.
            await phase(discover);
            const lists=new Map();
            await phase(async state=>{
                const rows=[],players=new Set(),visited=new Set();
                let next=pageURL(state.type,0),pages=0,previousShort=false;
                while(next) {
                    aborted(runSignal);
                    if(visited.has(next) || visited.size>=MAX_PAGES_PER_CATEGORY) throw new Error('Repeated or excessive ranking pages.');
                    visited.add(next);
                    const offset=Number(new URL(next).searchParams.get('offset'));
                    const parsed=await request(state,offset);
                    // Empty boundary probes are not extra loaded record pages.
                    if(parsed.empty && pages>0) {state.total=pages;state.discoveryReason=null;state.done=true;emit(state,'load',pages,rows.length);emitPreview(true);break;}
                    if(previousShort && !parsed.empty) throw new Error(`Incomplete source page followed by records [category=${state.type}; phase=ranking-page; offset=${offset}]; no complete ranking can be produced.`);
                    for(const row of parsed.rows) {
                        if(players.has(row.id)) throw new Error('Repeated player across ranking pages; reload once the rankings settle.');
                        players.add(row.id);rows.push(row);
                        if(typeof onPreview === 'function') state.previewRows.set(row.id,row);
                    }
                    if(!parsed.rows.length && parsed.next) throw new Error('Empty page with more ranking pages.');
                    next=parsed.next;
                    // Reuse a verified empty boundary instead of following a mechanical next link into it.
                    if(next && state.cache.get(Number(new URL(next).searchParams.get('offset')))?.empty) next=null;
                    previousShort=Boolean(next && state.pageSize !== null && parsed.rows.length<state.pageSize);
                    pages++;state.pages=pages;overallPages++;
                    // Follow native navigation even when the discovered boundary has changed.
                    if(!next) {state.total=pages;state.discoveryReason=null;state.done=true;}
                    else if(state.total !== null && pages>=state.total) state.total=null;
                    emit(state,'load',pages,rows.length);
                    emitPreview(state.done);
                }
                lists.set(state.type,rows);
            });
            aborted(runSignal);
            const mergeStarted=clock();
            try {return combine(...TYPES.map(type=>lists.get(type) || []));}
            finally {mergeMs+=clock()-mergeStarted;}
        } finally {
            if(signal) signal.removeEventListener('abort',cancel);
            if(typeof onMetrics === 'function') {
                try {onMetrics({requests,responseMs,parseMs,mergeMs,previews,maxInFlight,elapsedMs:clock()-startedAt});}
                catch(_) { /* Performance observers must not change ranking results or errors. */ }
            }
        }
    }
    function createRankingCache(window) {
        const databaseName='sg-combined-ranking-cache',storeName='snapshots',schema=1;
        const cosmetic=/^(?:cosmetic-name|cosmetic-name-animated|cosmetic-name-(?:pink|green|turquoise|blue|red|purple|brown))$/;
        const worldFor=base=>{
            const url=new URL(base);
            if(!['https:','http:'].includes(url.protocol)) throw new Error('Invalid ranking cache world.');
            return url.origin;
        };
        const validText=(value,maximum)=>typeof value==='string' && value.trim().length>0 && value.length<=maximum;
        const validId=value=>typeof value==='string' && /^[1-9]\d{0,29}$/.test(value);
        function normalizeRows(rows,base) {
            if(!Array.isArray(rows) || rows.length>500000) throw new Error('Invalid ranking cache rows.');
            const ids=new Set();
            const result=Array.from(rows,row=>{
                if(!row || !validId(row.id) || !validText(row.name,256) || ids.has(row.id)) throw new Error('Invalid or duplicate ranking cache player.');
                ids.add(row.id);
                if(row.pending && Object.values(row.pending).some(Boolean)) throw new Error('Incomplete preview cannot be cached.');
                for(const key of ['scavenge','loot','villages']) if(!Number.isSafeInteger(row[key]) || row[key]<0) throw new Error('Invalid ranking cache value.');
                const total=row.scavenge+row.loot;
                if(!Number.isSafeInteger(total) || row.total!==total) throw new Error('Invalid ranking cache total.');
                for(const key of ['scavengeDate','lootDate','villagesDate']) if(!validText(row[key],128)) throw new Error('Invalid ranking cache record date.');
                if(row.classes !== undefined && (!Array.isArray(row.classes) || row.classes.length>16 || row.classes.some(name=>typeof name!=='string'))) throw new Error('Invalid ranking cache classes.');
                const classes=[...new Set((row.classes||[]).filter(name=>cosmetic.test(name)))];
                let tribe=null;
                if(row.tribe != null) {
                    if(!validId(row.tribe.id) || !validText(row.tribe.name,256)) throw new Error('Invalid ranking cache tribe.');
                    tribe={id:row.tribe.id,name:row.tribe.name,href:gameURL(base,{screen:'info_ally',id:row.tribe.id})};
                }
                return {id:row.id,name:row.name,classes,tribe,href:gameURL(base,{screen:'info_player',id:row.id}),scavenge:row.scavenge,loot:row.loot,villages:row.villages,total,scavengeDate:row.scavengeDate,lootDate:row.lootDate,villagesDate:row.villagesDate};
            }).sort((a,b)=>b.total-a.total || numericIDs.compare(a.id,b.id));
            result.forEach((row,index)=>{row.rank=index && row.total===result[index-1].total ? result[index-1].rank : index+1;});
            return result;
        }
        const validTime=value=>Number.isSafeInteger(value) && value>0 && !Number.isNaN(new Date(value).getTime());
        function openDatabase(signal) {
            return new Promise((resolve,reject)=>{
                let settled=false,timer=null,opened=null;
                const cancel=()=>finish(new Error('Ranking cache operation cancelled.'));
                const finish=(error,db)=>{
                    if(settled) {db?.close();return;}
                    settled=true;
                    if(timer !== null) window.clearTimeout(timer);
                    signal?.removeEventListener('abort',cancel);
                    if(error) {opened?.close();reject(error);} else resolve(db);
                };
                try {
                    aborted(signal);
                    signal?.addEventListener('abort',cancel,{once:true});
                    const factory=window.indexedDB;
                    if(!factory) throw new Error('Ranking cache storage is unavailable.');
                    const request=factory.open(databaseName,1);
                    timer=window.setTimeout(()=>finish(new Error('Ranking cache storage did not open in time.')),3000);
                    request.onblocked=()=>finish(new Error('Ranking cache storage is blocked by another page.'));
                    request.onerror=()=>finish(request.error || new Error('Ranking cache storage could not open.'));
                    request.onupgradeneeded=()=>{
                        if(settled) {request.transaction?.abort();return;}
                        opened=request.result;
                        try {if(!opened.objectStoreNames.contains(storeName)) opened.createObjectStore(storeName);}
                        catch(error) {request.transaction?.abort();finish(error);}
                    };
                    request.onsuccess=()=>{
                        opened=request.result;opened.onversionchange=()=>opened.close();finish(null,opened);
                    };
                } catch(error) {finish(error);}
            });
        }
        async function transaction(mode,operation,signal) {
            const db=await openDatabase(signal);
            return new Promise((resolve,reject)=>{
                let tx,value,failure=null;
                const cancel=()=>{failure=new Error('Ranking cache operation cancelled.');try{tx.abort();}catch(_){/* A committed transaction cannot be rolled back. */}};
                const cleanup=()=>{signal?.removeEventListener('abort',cancel);db.close();};
                try {
                    aborted(signal);
                    tx=db.transaction(storeName,mode);
                    tx.oncomplete=()=>{cleanup();resolve(value);};
                    tx.onerror=()=>{failure=tx.error || failure;};
                    tx.onabort=()=>{cleanup();reject(failure || tx.error || new Error('Ranking cache transaction aborted.'));};
                    signal?.addEventListener('abort',cancel,{once:true});
                    const request=operation(tx.objectStore(storeName));
                    request.onsuccess=()=>{value=request.result;};
                    request.onerror=()=>{failure=request.error;};
                } catch(error) {
                    if(tx) {failure=error;try{tx.abort();}catch(_){cleanup();reject(error);}}
                    else {cleanup();reject(error);}
                }
            });
        }
        return {
            async read(base,{includeVillages=true}={}) {
                if(typeof includeVillages!=='boolean') throw new Error('Invalid ranking cache mode.');
                const world=worldFor(base),key=includeVillages ? world : world+'|resources';
                const snapshot=await transaction('readonly',store=>store.get(key));
                if(!snapshot || snapshot.schema!==schema || snapshot.complete!==true || snapshot.world!==world || !validTime(snapshot.loadedAt)) return null;
                const storedMode=snapshot.includeVillages===undefined ? true : snapshot.includeVillages;
                if(storedMode!==includeVillages) return null;
                try {return {rows:normalizeRows(snapshot.rows,base),loadedAt:snapshot.loadedAt,includeVillages};}
                catch(_) {return null;}
            },
            async write(base,rows,loadedAt,options) {
                aborted(options?.signal);
                if(options?.complete!==true) throw new Error('Only a complete ranking snapshot can be cached.');
                if(!validTime(loadedAt)) throw new Error('Invalid ranking cache load time.');
                const includeVillages=options.includeVillages===undefined ? true : options.includeVillages;
                if(typeof includeVillages!=='boolean') throw new Error('Invalid ranking cache mode.');
                const world=worldFor(base),key=includeVillages ? world : world+'|resources',normalized=normalizeRows(rows,base);
                const records=normalized.map(row=>({id:row.id,name:row.name,classes:row.classes,tribe:row.tribe ? {id:row.tribe.id,name:row.tribe.name} : null,scavenge:row.scavenge,loot:row.loot,villages:row.villages,total:row.total,scavengeDate:row.scavengeDate,lootDate:row.lootDate,villagesDate:row.villagesDate}));
                await transaction('readwrite',store=>store.put({schema,world,complete:true,loadedAt,includeVillages,rows:records},key),options.signal);
            }
        };
    }
    function formatDuration(milliseconds) {
        const seconds=Math.round(Math.max(0,milliseconds)/100)/10;
        const minutes=Math.floor(seconds/60);
        return minutes ? `${minutes}m ${(seconds-minutes*60).toFixed(1)}s` : `${seconds.toFixed(1)}s`;
    }
    function mount(window, cache, loader = loadRankings) {
        const launchURL=new URL(window.location.href);
        if(launchURL.pathname.endsWith('/game.php') && (launchURL.searchParams.get('screen')!=='ranking' || launchURL.searchParams.get('mode')!=='in_a_day')) {
            // Full game navigation ends this execution; click the quickbar again after arrival.
            window.location.assign(gameURL(launchURL.href,{screen:'ranking',mode:'in_a_day',type:'scavenge'}));
            return;
        }
        const document = window.document;
        const existing = document.getElementById('sg-combined-records');
        if (existing) {existing.scrollIntoView?.();return;}
        const panel=document.createElement('section');panel.id='sg-combined-records';panel.className='vis';
        panel.style.cssText='padding:12px;margin:12px 0;overflow-x:auto;';
        const add=(tag,text,parent=panel)=>{const el=document.createElement(tag);if(text !== undefined)el.textContent=text;if(tag==='td')el.className='lit-item';if(tag==='button')el.className='btn';parent.append(el);return el;};
        add('h2','Combined daily records');
        const description=add('p','Best-ever scavenged + plundered records; dates may differ.');description.style.margin='6px 0';description.title='Only players with at least one listed resource record are included.';
        const summary=add('p');summary.style.margin='6px 0 10px';
        const status=add('span','Ready. Load rankings to calculate totals.',summary);status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.title='Records can change while loading; this is not an atomic snapshot.';
        const snapshotInfo=add('span',undefined,summary);snapshotInfo.dataset.role='snapshot';snapshotInfo.hidden=true;snapshotInfo.style.display='none';
        const cacheNotice=add('p');cacheNotice.dataset.role='cache-notice';cacheNotice.hidden=true;cacheNotice.style.display='none';
        const loadDetails=add('details');loadDetails.dataset.role='load-details';loadDetails.hidden=true;loadDetails.style.cssText='display:none;margin-bottom:12px;';
        add('summary','Loading details',loadDetails);const timingText=add('p',undefined,loadDetails);
        const actions=add('div');actions.dataset.role='actions';actions.style.cssText='display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px;';
        const buttons=add('div',undefined,actions);buttons.style.cssText='display:flex;align-items:center;gap:4px;';
        const load=add('button','Load rankings',buttons);load.dataset.action='load';load.type='button';
        const refresh=add('button','Refresh',buttons);refresh.dataset.action='refresh';refresh.type='button';refresh.hidden=true;refresh.style.display='none';
        const cancel=add('button','Cancel',buttons);cancel.dataset.action='cancel';cancel.type='button';cancel.disabled=true;
        const close=add('button','Close',buttons);close.dataset.action='close';close.type='button';
        const viewLabel=add('label','View ',actions),view=add('select',undefined,viewLabel);view.dataset.field='view';view.name='sg-record-view';view.disabled=true;
        for(const [value,title] of [['players','Individual players'],['tribes','Per tribe']]){const option=add('option',title,view);option.value=value;}
        const tribeFilter=add('div',undefined,actions);tribeFilter.dataset.role='tribe-filter';tribeFilter.style.cssText='display:inline-flex;align-items:center;gap:4px;';
        const tribeLabel=add('label',undefined,tribeFilter),only=add('input',undefined,tribeLabel);only.type='checkbox';only.name='sg-tribe-members';only.dataset.field='tribe-only';tribeLabel.append(document.createTextNode('Show just tribe members'));
        const tribeSelect=add('select',undefined,tribeFilter);tribeSelect.dataset.field='tribe';tribeSelect.name='sg-filter-tribe';tribeSelect.setAttribute('aria-label','Filter tribe');
        const villageLabel=add('label',undefined,actions),includeVillages=add('input',undefined,villageLabel);includeVillages.type='checkbox';includeVillages.name='sg-include-villages';includeVillages.dataset.field='include-villages';includeVillages.checked=true;villageLabel.append(document.createTextNode('Load village counts'));
        const output=add('div');
        let controller=null,ticker=null,epoch=0,model=null,lastComplete=null,refreshing=false,page=0,pageSize=25,viewName='players',tribeOnly=false;
        const queries={players:'',tribes:''},drafts={players:'',tribes:''};
        const viewer=window.game_data?.player,currentURL=window.location.href;
        const ownTribe=viewer?.ally!=null && /^[1-9]\d*$/.test(String(viewer.ally))?String(viewer.ally):null;
        let selectedTribe=ownTribe||'';
        const updateTribeFilter=()=>{
            // The aggregate dataset already follows combined totals, including competition-rank ties.
            const tribes=new Map((model?.datasets.tribes||[]).map(row=>[row.id,row]));
            if(ownTribe&&!tribes.has(ownTribe))tribes.set(ownTribe,{id:ownTribe,name:'Your tribe'});
            if(selectedTribe&&!tribes.has(selectedTribe))tribes.set(selectedTribe,{id:selectedTribe,name:'Selected tribe'});
            const ordered=[...tribes.values()];
            if(ownTribe&&tribes.has(ownTribe)){const index=ordered.findIndex(row=>row.id===ownTribe);ordered.unshift(...ordered.splice(index,1));}
            tribeSelect.replaceChildren();const blank=add('option','Select tribe',tribeSelect);blank.value='';
            for(const row of ordered){const title=model?.complete&&row.rank?`${row.rank}. ${row.name}`:row.name;const option=add('option',title,tribeSelect);option.value=row.id;}
            tribeSelect.value=selectedTribe;only.checked=tribeOnly;only.disabled=!selectedTribe;
            only.title=only.disabled?'Select a tribe to filter its members.':'';
            tribeFilter.hidden=viewName==='tribes';tribeFilter.style.display=tribeFilter.hidden?'none':'inline-flex';
        };
        try {if(cache === undefined)cache=createRankingCache(window);}
        catch(error){cache={read:async()=>{throw error;},write:async()=>{throw error;}};}
        const notice=message=>{if(panel.isConnected){cacheNotice.textContent=message;cacheNotice.hidden=!message;cacheNotice.style.display=message?'':'none';}};
        const clearTicker=()=>{if(ticker !== null){window.clearInterval(ticker);ticker=null;}};
        const updateActions=()=>{load.hidden=Boolean(lastComplete);refresh.hidden=!lastComplete;load.style.display=load.hidden?'none':'';refresh.style.display=refresh.hidden?'none':'';load.disabled=refresh.disabled=controller !== null;cancel.disabled=controller === null;includeVillages.disabled=controller !== null;};
        const updateSnapshotInfo=()=>{
            snapshotInfo.hidden=!model;snapshotInfo.style.display=model?'':'none';
            if(!model)return;
            const mode=model.includeVillages?'Village counts included.':'Village counts not loaded.';
            const nextMode=model.includeVillages!==includeVillages.checked?` Next refresh: village counts ${includeVillages.checked?'included':'not loaded'}.`:'';
            if(!model.complete){snapshotInfo.title='No complete snapshot has been saved.';snapshotInfo.textContent=' '+mode+nextMode+' '+(model.stopped?'Incomplete preview — loading stopped. No complete snapshot was saved. World ranks and leader percentages are unavailable.':'Incomplete preview — loading continues in this page. Missing values are pending; world ranks and leader percentages appear only after completion.');return;}
            const when=model.loadedTimeText;
            snapshotInfo.textContent=` ${refreshing?'Displaying saved data while refreshing · ':''}Last loaded ${when} · ${mode}${model.saved?'':' Not saved in this browser.'}${nextMode}`;
            snapshotInfo.title=`${model.saved?'Saved in this browser.':'Not saved in this browser.'} Relative dates such as yesterday refer to this snapshot's load time.`;
        };
        const prepare=(rows,meta)=>{
            const datasets={players:rows,tribes:aggregateTribes(rows)},maxima={};
            for(const name of ['players','tribes'])maxima[name]=datasets[name].reduce((max,row)=>({scavenge:Math.max(max.scavenge,row.scavenge),loot:Math.max(max.loot,row.loot),total:Math.max(max.total,row.total)}),{scavenge:0,loot:0,total:0});
            return {includeVillages:true,...meta,rows,datasets,maxima,loadedTimeText:meta.complete?new Date(meta.loadedAt).toLocaleString():'',unaffiliated:rows.length-datasets.tribes.reduce((sum,row)=>sum+row.members,0)};
        };
        const percentageFormat=new Intl.NumberFormat(undefined,{maximumFractionDigits:2});
        const withPercentage=(value,maximum)=>{
            const percent=maximum===0?'—':value===maximum?'100%':`${percentageFormat.format(Math.min(99.99,value/maximum*100))}%`;
            return `${value.toLocaleString()} (${percent})`;
        };
        const render=()=>{
            const previousSearch=output.querySelector('[data-field="search"]');
            const restoreSearchFocus=previousSearch===document.activeElement;
            const caret=restoreSearchFocus?[previousSearch.selectionStart,previousSearch.selectionEnd]:null;
            output.replaceChildren();updateTribeFilter();
            if(!model){view.disabled=true;return null;}
            const isTribe=viewName==='tribes',allEntries=model.datasets[viewName],max=model.maxima[viewName],preview=!model.complete;
            const query=queries[viewName].toLowerCase();
            const entries=allEntries.filter(row=>(isTribe||!tribeOnly||!selectedTribe||row.tribe?.id===selectedTribe)&&(!query||row.name.toLowerCase().includes(query)||(!isTribe&&row.tribe?.name.toLowerCase().includes(query))));
            const viewerId=isTribe?viewer?.ally:viewer?.id;
            const identified=viewerId!=null&&String(viewerId)!=='0';
            const viewerIndex=identified?entries.findIndex(row=>row.id===String(viewerId)):-1;
            const viewerHidden=identified&&viewerIndex<0&&allEntries.some(row=>row.id===String(viewerId));
            const pages=Math.max(1,Math.ceil(entries.length/pageSize));page=Math.min(page,pages-1);
            view.disabled=false;view.value=viewName;
            if(isTribe){
                add('p',"Tribe totals sum listed members' personal daily records, potentially from different dates. Players listed counts resource-record contributors, not the full tribe roster.",output);
                add('p',`${model.unaffiliated} ${preview?'loaded ':''}player${model.unaffiliated===1?'':'s'} without a tribe excluded from the tribe ranking.${preview?' Tribe sums and player counts are provisional.':''}`,output);
            }
            if(query||(!isTribe&&tribeOnly&&selectedTribe)) {
                const summary=add('p',`${entries.length} of ${allEntries.length} ${isTribe?'tribes':'players'} match the current filters.${preview?' These loaded results are provisional.':' World ranks and leader percentages remain unchanged.'}`,output);summary.dataset.role='search-results';
            }
            const controls=add('div',undefined,output);controls.dataset.role='pagination';controls.style.cssText='display:flex;align-items:center;gap:4px;flex-wrap:wrap;margin-bottom:6px;';
            if(!entries.length)add('p',`No matching ${isTribe?'tribes':'players'}. Clear the search or adjust the filters.`,output);
            const table=add('table',undefined,output);table.className='vis';table.style.width='100%';
            const head=add('thead',undefined,table),hr=add('tr',undefined,head);
            const headers=isTribe?['Rank','Tribe','Combined total','Plundered record','Villages plundered','Scavenged record',preview?'Players loaded':'Players listed']:['Rank','Player','Tribe','Combined total','Plundered record','Villages plundered','Resource date','Scavenged record','Date'];
            for(const title of headers)add('th',title,hr);
            const body=add('tbody',undefined,table);let selfRow=null;
            const link=(cell,record)=>{cell.classList.add('nowrap');if(record?.href){const a=add('a',record.name,cell);a.href=record.href;a.classList.add(...(record.classes||[]));}else cell.textContent='—';};
            const number=(row,key)=>{
                if(!preview)return withPercentage(row[key],max[key]);
                if(isTribe)return '≥ '+row[key].toLocaleString();
                if(key!=='total'&&row.pending?.[key])return '…';
                return (key==='total'&&row.pending?.total?'≥ ':'')+row[key].toLocaleString();
            };
            const dateCell=(row,key,pending,tr)=>{const cell=add('td',preview&&row.pending?.[pending]?'…':row[key],tr);if(model.complete)cell.title=`Record date as displayed at snapshot load time: ${model.loadedTimeText}. Relative dates refer to that snapshot.`;return cell;};
            for(const row of entries.slice(page*pageSize,(page+1)*pageSize)){
                const tr=add('tr',undefined,body);
                if(isTribe&&viewer?.ally&&String(viewer.ally)!=='0'&&row.id===String(viewer.ally)){tr.className='lit2';tr.title='Your tribe';tr.tabIndex=-1;selfRow=tr;}
                else if(!isTribe&&viewer&&row.id===String(viewer.id)){tr.className='lit';tr.title='Your player';tr.tabIndex=-1;selfRow=tr;}
                else if(!isTribe&&viewer?.ally&&String(viewer.ally)!=='0'&&row.tribe?.id===String(viewer.ally)){tr.className='lit2';tr.title='Your tribe';}
                add('td',preview?'—':String(row.rank),tr);link(add('td',undefined,tr),row);if(!isTribe)link(add('td',undefined,tr),row.tribe);
                const total=add('td',undefined,tr);total.classList.add('nowrap');add('strong',number(row,'total'),total);
                add('td',number(row,'loot'),tr).classList.add('nowrap');
                const villagePending=preview&&!isTribe&&row.pending?.villages;
                const villageText=!model.includeVillages?'Not loaded':villagePending?'…':(preview&&isTribe?'≥ ':'')+row.villages.toLocaleString();
                let villageDetail=!model.includeVillages?'Village counts were not loaded in this snapshot.':villagePending?'Pending — this village record has not loaded yet.':isTribe?`Sum of listed members' separate best daily villages plundered records: ${row.villages.toLocaleString()}. These records may come from different dates; there is no single tribe record date.`:`Best daily villages plundered record: ${row.villages.toLocaleString()}; date: ${row.villagesDate}. This record may be from a different day than the resource record.`;
                if(model.complete)villageDetail+=` Snapshot load time: ${model.loadedTimeText}; relative dates refer to that time.`;
                const villages=add('td',villageText,tr);villages.classList.add('nowrap');villages.title=villageDetail;villages.setAttribute('aria-label',villageDetail);
                if(!isTribe)dateCell(row,'lootDate','loot',tr);
                add('td',number(row,'scavenge'),tr).classList.add('nowrap');
                if(isTribe)add('td',String(row.members),tr);else dateCell(row,'scavengeDate','scavenge',tr);
            }
            const prev=add('button','Previous',controls);prev.type='button';prev.dataset.action='previous';prev.disabled=page===0;prev.onclick=()=>{page--;render();};
            add('span',` ${preview?'Preview page':'Page'} ${page+1} of ${pages} `,controls);
            const next=add('button','Next',controls);next.type='button';next.dataset.action='next';next.disabled=page+1>=pages;next.onclick=()=>{page++;render();};
            const sizeLabel=add('label',isTribe?' Tribes per page ':' Players per page ',controls),size=add('select',undefined,sizeLabel);size.dataset.field='page-size';size.name='sg-page-size';
            for(const count of [25,50,100,250]){const option=add('option',String(count),size);option.value=String(count);}size.value=String(pageSize);size.onchange=()=>{const value=Number(size.value);if([25,50,100,250].includes(value)){pageSize=value;page=0;render();}};
            const jump=add('form',undefined,controls);jump.style.display='inline-block';jump.autocomplete='off';
            const jumpLabel=add('label',' Go to page ',jump),input=add('input',undefined,jumpLabel);input.type='number';input.min='1';input.max=String(pages);input.step='1';input.value=String(page+1);input.dataset.field='page-number';input.name='sg-page-number';input.autocomplete='off';input.style.width='5em';
            const go=add('button','Go',jump);go.type='submit';go.dataset.action='go';
            const self=add('button',isTribe?'Go to your tribe':'Go to yourself',controls);self.type='button';self.dataset.action='self';self.style.marginLeft='4px';self.disabled=viewerIndex<0;
            if(self.disabled)self.title=viewerHidden?`${isTribe?'Your tribe':'Your player'} is hidden by the current filters.`:isTribe?(!viewer?.ally||String(viewer.ally)==='0'?'Current tribe identity is unavailable.':preview?'Your tribe has not loaded yet.':'Your tribe is not listed in these records.'):(viewer?.id==null?'Current player identity is unavailable.':preview?'Your player has not loaded yet.':'Your player is not listed in these records.');
            self.onclick=()=>{if(viewerIndex<0)return;page=Math.floor(viewerIndex/pageSize);const row=render();row?.scrollIntoView?.({block:'center',behavior:'smooth'});row?.focus({preventScroll:true});};
            const searchForm=add('form',undefined,controls);searchForm.dataset.role='search-form';searchForm.autocomplete='off';searchForm.style.cssText='display:inline-flex;align-items:center;gap:4px;margin-left:6px;';
            const searchLabel=add('label','Search: ',searchForm),search=add('input',undefined,searchLabel);search.type='text';search.name='sg-record-search';search.autocomplete='off';search.dataset.field='search';search.value=drafts[viewName];search.placeholder=isTribe?'Tribe tag':'Player or tribe';search.style.width='12em';
            search.oninput=()=>{drafts[viewName]=search.value;clearSearch.disabled=!search.value&&!queries[viewName];};
            const searchGo=add('button','Go',searchForm);searchGo.type='submit';searchGo.dataset.action='search';
            searchForm.onsubmit=event=>{event.preventDefault();drafts[viewName]=search.value;queries[viewName]=search.value.trim();page=0;render();};
            const clearSearch=add('button','Clear',searchForm);clearSearch.type='button';clearSearch.dataset.action='clear-search';clearSearch.disabled=!drafts[viewName]&&!queries[viewName];clearSearch.onclick=()=>{queries[viewName]=drafts[viewName]='';page=0;render();};
            const error=add('span','',controls);error.dataset.role='page-error';error.setAttribute('role','alert');
            jump.noValidate=true;jump.onsubmit=event=>{event.preventDefault();const value=Number(input.value);if(!input.value.trim()||!Number.isInteger(value)||value<1||value>pages){error.textContent=` Enter a whole page number between 1 and ${pages}.`;return;}page=value-1;render();};
            if(restoreSearchFocus){search.focus({preventScroll:true});if(caret[0]!==null)search.setSelectionRange(Math.min(caret[0],search.value.length),Math.min(caret[1],search.value.length));}
            return selfRow;
        };
        only.onchange=()=>{tribeOnly=only.checked;page=0;render();};
        tribeSelect.onchange=()=>{selectedTribe=tribeSelect.value;page=0;render();};
        view.onchange=()=>{if(model&&model.datasets[view.value]){viewName=view.value;page=0;render();}};
        const install=prepared=>{model=prepared;if(model.complete)lastComplete=model;updateSnapshotInfo();render();updateActions();};
        const stop=()=>{clearTicker();controller?.abort();};cancel.onclick=stop;close.onclick=()=>{epoch++;stop();panel.remove();};
        const startLoad=async()=>{
            const runEpoch=++epoch,runIncludeVillages=includeVillages.checked;notice('');refreshing=Boolean(lastComplete);
            if(!lastComplete){model=null;output.replaceChildren();snapshotInfo.hidden=true;view.disabled=true;}
            controller=new AbortController();const runController=controller,startedAt=window.performance.now();updateActions();updateSnapshotInfo();
            let metrics=null,uiMs=0,savingMs=0;
            loadDetails.hidden=false;loadDetails.style.display='';timingText.textContent='Collecting timings for this load.';
            const displayWork=work=>{const start=window.performance.now();try{return work();}finally{uiMs+=window.performance.now()-start;}};
            const updateDetails=()=>{
                if(!panel.isConnected||epoch!==runEpoch)return;
                const parts=metrics?[`${metrics.requests} requests`,`average response ${Math.round(metrics.responseMs/Math.max(1,metrics.requests))} ms (including download)`,`up to ${metrics.maxInFlight} in flight`,`page parsing ${formatDuration(metrics.parseMs)}`,`merging ${formatDuration(metrics.mergeMs)}`,`${metrics.previews} previews`]:['Request timings unavailable'];
                timingText.textContent=parts.concat([`table updates ${formatDuration(uiMs)}`,`saving ${formatDuration(savingMs)}`]).join('; ')+'. Requests overlap, so response averages and processing times are not separate wall-clock phases. Timings are for this load only.';
            };
            const elapsed=()=>formatDuration(window.performance.now()-startedAt);let progressText=refreshing?'Refreshing rankings; displaying the previous complete snapshot.':'Starting ranking load.';
            const active=()=>panel.isConnected&&epoch===runEpoch&&controller===runController&&!runController.signal.aborted;
            const updateStatus=()=>{if(active())status.textContent=`${progressText} Elapsed: ${elapsed()}.`;};
            clearTicker();ticker=window.setInterval(updateStatus,1000);updateStatus();
            try {
                const current=new URL(window.location.href);
                if(current.pathname!=='/game.php'||current.searchParams.get('screen')!=='ranking'||current.searchParams.get('mode')!=='in_a_day')throw new Error('Open Rankings → In a day before running this script.');
                const options={url:current.href,includeVillages:runIncludeVillages,concurrency:3,fetch:window.fetch.bind(window),parseHTML:html=>new window.DOMParser().parseFromString(html,'text/html'),signal:runController.signal,onMetrics:value=>{if(panel.isConnected&&epoch===runEpoch){metrics=value;updateDetails();}},onProgress:p=>{
                    if(p.phase==='discover')progressText=`Discovering page totals: ${CATEGORY_NAMES[p.type]}; ${p.requests} requests made.`;
                    else {const reason=p.unknownReasons?.length?` Totals unavailable: ${p.unknownReasons.map(item=>`${CATEGORY_NAMES[item.type]} (${item.code} at offset ${item.offset})`).join('; ')}.`:'';progressText=`Loading ${CATEGORY_NAMES[p.type]}: ${p.pages} of ${p.totalPages===null?'unknown':p.totalPages} pages; overall ${p.overallPages} of ${p.overallTotalPages===null?'unknown':p.overallTotalPages} pages; ${p.players} records in this category.${reason}`;}
                    if(p.categoryProgress?.length){
                        const counts=p.categoryProgress.map(item=>`${CATEGORY_NAMES[item.type]}: ${item.pages||0} of ${(item.total??item.totalPages)==null?'unknown':(item.total??item.totalPages)} pages${item.done?' (complete)':''}`).join('; ');
                        progressText=`${p.phase==='discover'?'Discovering page totals':'Loading'} — ${counts}; overall ${p.overallPages||0} of ${p.overallTotalPages==null?'unknown':p.overallTotalPages} pages.${p.phase==='discover'?` ${p.requests} requests made.`:''}`;
                        if(p.unknownReasons?.length)progressText+=` Totals unavailable: ${p.unknownReasons.map(item=>`${CATEGORY_NAMES[item.type]} (${item.code} at offset ${item.offset})`).join('; ')}.`;
                    }
                    updateStatus();
                }};
                if(!lastComplete)options.onPreview=snapshot=>{if(active()&&snapshot.complete===false){displayWork(()=>install(prepare(snapshot.rows,{complete:false,cached:false,loadedAt:null,stopped:false,includeVillages:runIncludeVillages})));}};
                const rows=await loader(options);aborted(runController.signal);if(!active())return;
                const loadedAt=Date.now(),prepared=displayWork(()=>prepare(rows,{complete:true,cached:false,loadedAt,saved:false,includeVillages:runIncludeVillages}));
                progressText='Saving complete ranking snapshot.';updateStatus();
                const savingStarted=window.performance.now();
                try {await cache.write(current.href,rows,loadedAt,{complete:true,includeVillages:runIncludeVillages,signal:runController.signal});prepared.saved=true;}
                catch(error){if(runController.signal.aborted)throw error;notice(`Cache could not be saved: ${error.message}. Fresh results are available; any previous saved snapshot remains unchanged.`);}
                finally{savingMs=window.performance.now()-savingStarted;}
                aborted(runController.signal);if(!active())return;
                refreshing=false;displayWork(()=>install(prepared));clearTicker();
                status.textContent=`Complete: ${rows.length.toLocaleString()} players. Loaded in ${elapsed()}.`;
            } catch(error) {
                clearTicker();refreshing=false;
                if(panel.isConnected&&epoch===runEpoch){if(model&&!model.complete)model.stopped=true;updateSnapshotInfo();const retained=lastComplete?' Previous complete snapshot remains displayed.':model?' Incomplete preview remains displayed; no complete snapshot was saved.':' No ranking produced.';status.textContent=runController.signal.aborted?`Cancelled after ${elapsed()}.${retained}`:`No ranking produced after ${elapsed()}: ${error.message}.${retained}`;}
            } finally {clearTicker();updateDetails();if(controller===runController)controller=null;updateActions();}
        };
        load.onclick=startLoad;refresh.onclick=startLoad;
        (document.getElementById('content_value')||document.body).prepend(panel);
        const restoreCached=async(startup=false)=>{
            const hydrationEpoch=epoch,requested=includeVillages.checked;
            try {
                let saved=await cache.read(currentURL,{includeVillages:requested});
                if(startup&&!saved&&requested&&panel.isConnected&&epoch===hydrationEpoch&&!controller)saved=await cache.read(currentURL,{includeVillages:false});
                if(!saved||!panel.isConnected||epoch!==hydrationEpoch||controller)return;
                install(prepare(saved.rows,{complete:true,cached:true,loadedAt:saved.loadedAt,saved:true,includeVillages:saved.includeVillages!==false}));
                status.textContent=`Cached snapshot: ${saved.rows.length.toLocaleString()} players.`;
            } catch(error){if(panel.isConnected&&epoch===hydrationEpoch&&!controller)notice(`Saved rankings unavailable: ${error.message}. Manual loading is still available.`);}
        };
        includeVillages.onchange=()=>{if(controller)return;epoch++;updateSnapshotInfo();restoreCached();};
        updateTribeFilter();restoreCached(true);
    }
    if (typeof module !== 'undefined' && module.exports) module.exports = {parseScore, gameURL, parsePage, combine, aggregateTribes, loadRankings, createRankingCache, mount};
    else mount(window);
}());
