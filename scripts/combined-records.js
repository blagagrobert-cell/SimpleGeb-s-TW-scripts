/* Simple Geb — Combined daily records v0.10.13
 * Script Library review candidate. Standalone ranking reads stay on the game origin.
 * The optional hosted entry resolves a public GitHub release and loads it through jsDelivr.
 * No automatic game actions.
 * Records may have been achieved on different dates; this is not one day's income.
 * Generated file. Edit src/ modules and run npm run build.
 */
(function () {
    'use strict';
    const VERSION='0.10.13';
    const EDITION=Object.freeze({"maximumConcurrency":64,"minimumDelay":null,"defaultDelay":50,"defaultConcurrency":32,"delayOptions":[300,100,50,25],"concurrencyOptions":[64,32,18,6,3],"settingsNamespace":"sg-combined-records:settings:v1","automaticToday":true,"worldRefreshInterval":0});
    // Source: src/development/bootstrap.js
    const UPDATE_LAUNCH_KEY='__sgCombinedRecordsUpdateV1';
    // Keep this protocol stable: an older cached entry can launch a newer immutable file.
    const LATEST_LAUNCH_KEY='__sgCombinedRecordsLatestV1';
    const browser=typeof module!=='undefined'&&module.exports?null:typeof window!=='undefined'?window:null;
    const entry=browser?.document?.currentScript,entryLaunch=entry?.[LATEST_LAUNCH_KEY];
    const entryUpdate=entry?.[UPDATE_LAUNCH_KEY];
    if(entryUpdate&&(entryUpdate.cancelled||browser[UPDATE_LAUNCH_KEY]!==entryUpdate||entryUpdate.version!==VERSION||!entryUpdate.panel?.isConnected))return;
    if(entryLaunch&&(entryLaunch.cancelled||browser[LATEST_LAUNCH_KEY]!==entryLaunch))return;
    if(browser&&isAutomaticEntry(entry)){launchLatest(browser);return;}
    function isAutomaticEntry(script){
        if(!script?.src)return false;
        try{
            const url=new URL(script.src);
            if(url.origin!=='https://cdn.jsdelivr.net'||url.username||url.password)return false;
            const path=decodeURIComponent(url.pathname);
            return path==='/gh/blagagrobert-cell/SimpleGeb-s-TW-scripts@codex/combined-records/scripts/combined-records.js'||url.searchParams.get('sg_latest')==='1'&&/^\/gh\/blagagrobert-cell\/SimpleGeb-s-TW-scripts@[a-f0-9]{40}\/scripts\/combined-records\.js$/.test(path);
        }catch{return false;}
    }
    function launchLatest(window){
        const document=window.document,existing=document.getElementById('sg-combined-records');
        if(existing){existing.scrollIntoView?.();return;}
        if(window[LATEST_LAUNCH_KEY])return;
        const controller=new window.AbortController(),state={cancelled:false};
        window[LATEST_LAUNCH_KEY]=state;
        const counterKey=LATEST_LAUNCH_KEY+'Counter',previous=window[counterKey];
        const counter=window[counterKey]=Number.isSafeInteger(previous)&&previous<Number.MAX_SAFE_INTEGER?previous+1:1;
        let script,timer;
        const active=()=>!state.cancelled&&window[LATEST_LAUNCH_KEY]===state;
        const timeout=new Promise((resolve,reject)=>{
            timer=window.setTimeout(()=>{
                state.cancelled=true;controller.abort();reject(new Error('The latest-release lookup or script load timed out.'));
            },20000);
        });
        const load=async()=>{
            const url='https://api.github.com/repos/blagagrobert-cell/SimpleGeb-s-TW-scripts/git/ref/heads/release/combined-records?sg_latest='+Date.now()+'-'+counter;
            const response=await window.fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:controller.signal});
            if(!active())return;
            if(!response.ok)throw new Error('GitHub release lookup failed (HTTP '+response.status+'). Public API limits or network restrictions may apply.');
            const release=await response.json();
            if(!active())return;
            if(release?.ref!=='refs/heads/release/combined-records'||release.object?.type!=='commit'||typeof release.object.sha!=='string'||!/^[a-f0-9]{40}$/.test(release.object.sha))throw new Error('GitHub returned invalid release metadata.');
            await new Promise((resolve,reject)=>{
                script=document.createElement('script');
                script[LATEST_LAUNCH_KEY]=state;
                script.src='https://cdn.jsdelivr.net/gh/blagagrobert-cell/SimpleGeb-s-TW-scripts@'+release.object.sha+'/scripts/combined-records.js';
                script.crossOrigin='anonymous';script.referrerPolicy='no-referrer';
                script.onload=resolve;
                script.onerror=()=>reject(new Error('The validated release script could not load. Check network or content-security restrictions.'));
                document.head.appendChild(script);
            });
        };
        Promise.race([load(),timeout]).catch(error=>{
            state.cancelled=true;controller.abort();
            window.alert('Latest combined records could not load: '+(error?.message||'Unknown loading error.'));
        }).finally(()=>{
            window.clearTimeout(timer);
            if(script){script.onload=script.onerror=null;script.remove();}
            if(window[LATEST_LAUNCH_KEY]===state)delete window[LATEST_LAUNCH_KEY];
        });
    }
    // Source: src/development/panel-update.js
    function prepareExistingPanel(window,existing,launchContext){
        if(launchContext&&window[UPDATE_LAUNCH_KEY]===launchContext&&!launchContext.cancelled&&launchContext.panel===existing){existing.remove();return true;}
        existing.scrollIntoView?.();return false;
    }
    function addEditionHeading(add,heading,launchContext){
        const update=add('button','Update',heading);update.type='button';update.dataset.action='update';update.style.cssText='margin-left:0;vertical-align:middle;';
        const updateStatus=add('small',launchContext?`Updated to v${VERSION}.`:'',heading);updateStatus.dataset.role='update-status';updateStatus.setAttribute('aria-live','polite');updateStatus.style.cssText='font-size:60%;font-weight:normal;margin-left:0;';
        updateStatus.hidden=!updateStatus.textContent;updateStatus.style.display=updateStatus.hidden?'none':'';
        return {update,updateStatus};
    }
    function createEditionControls({window,document,panel,headingControls,isBusy,onActions,launchContext}){
        const {update,updateStatus}=headingControls;
        let panelClosed=false;
        let updateController=null;
        update.onclick=async()=>{
            if(isBusy()||updateController||!panel.isConnected||window[UPDATE_LAUNCH_KEY])return;
            const control=new AbortController(),state={panel,cancelled:false,version:null};updateController=control;window[UPDATE_LAUNCH_KEY]=state;
            let script,timer,rejectUpdate;
            const active=()=>!state.cancelled&&!control.signal.aborted&&window[UPDATE_LAUNCH_KEY]===state;
            const abortedUpdate=()=>{state.cancelled=true;rejectUpdate?.(Error('Update cancelled or timed out.'));};control.signal.addEventListener('abort',abortedUpdate,{once:true});
            const timeout=new Promise((_,reject)=>{rejectUpdate=reject;timer=window.setTimeout(()=>control.abort(),20000);});
            updateStatus.textContent='Checking for updates…';onActions();
            const read=async url=>{const response=await window.fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:control.signal});if(!response.ok)throw Error(`Update request failed (HTTP ${response.status}).`);const value=await response.json();if(!active())throw Error('Update cancelled.');return value;};
            const perform=async()=>{
                const release=await read('https://api.github.com/repos/blagagrobert-cell/SimpleGeb-s-TW-scripts/git/ref/heads/release/combined-records?sg_update='+Date.now()+'-'+Math.random().toString(36).slice(2));
                if(release?.ref!=='refs/heads/release/combined-records'||release.object?.type!=='commit'||typeof release.object.sha!=='string'||!/^[a-f0-9]{40}$/.test(release.object.sha))throw Error('Invalid release metadata.');
                const prefix='https://cdn.jsdelivr.net/gh/blagagrobert-cell/SimpleGeb-s-TW-scripts@'+release.object.sha+'/';
                const metadata=await read(prefix+'package.json');
                if(metadata?.name!=='simplegeb-tw-scripts'||!/^\d+\.\d+\.\d+$/.test(metadata.version||''))throw Error('Invalid release version.');
                const compare=metadata.version.split('.').map(Number),current=VERSION.split('.').map(Number);let order=0;
                for(let i=0;i<3;i++){if(!Number.isSafeInteger(compare[i]))throw Error('Invalid release version.');if(!order&&compare[i]!==current[i])order=compare[i]>current[i]?1:-1;}
                if(order<=0){updateStatus.textContent=order===0?`Already latest (v${VERSION}).`:`Running v${VERSION}; published version is older.`;return;}
                state.version=metadata.version;updateStatus.textContent=`Updating to v${state.version}…`;
                await new Promise((resolve,reject)=>{script=document.createElement('script');script[UPDATE_LAUNCH_KEY]=state;script.src=prefix+'scripts/combined-records.js';script.crossOrigin='anonymous';script.referrerPolicy='no-referrer';script.onload=()=>{const replacement=document.getElementById('sg-combined-records');if(replacement===panel||state.mounted!==replacement||replacement?.querySelector('[data-role="version"]')?.textContent!==`v${state.version}`)reject(Error('The new script could not replace the panel.'));else resolve();};script.onerror=()=>reject(Error('The updated script could not load.'));document.head.appendChild(script);});
            };
            try{await Promise.race([perform(),timeout]);}
            catch(error){if(!panelClosed&&!state.closedByUser){if(!panel.isConnected){document.getElementById('sg-combined-records')?.remove();(document.getElementById('content_value')||document.body).prepend(panel);}updateStatus.textContent=control.signal.aborted?'Update cancelled or timed out.':`Update failed: ${error.message}`;}state.cancelled=true;control.abort();}
            finally{window.clearTimeout(timer);control.signal.removeEventListener('abort',abortedUpdate);if(script){script.onload=script.onerror=null;script.remove();}if(window[UPDATE_LAUNCH_KEY]===state)delete window[UPDATE_LAUNCH_KEY];if(updateController===control)updateController=null;onActions();}
        };
        return {
            get busy(){return updateController!==null;},
            setDisabled(value){update.disabled=value;updateStatus.hidden=!updateStatus.textContent;updateStatus.style.display=updateStatus.hidden?'none':'';},
            abort(){updateController?.abort();},
            close(){panelClosed=true;if(launchContext){launchContext.closedByUser=true;launchContext.cancelled=true;}},
            mounted(){if(launchContext)launchContext.mounted=panel;}
        };
    }
    // Source: src/shared/profile.js
    function editionDelay(requestedDelay){
        if(EDITION.minimumDelay===null)return requestedDelay;
        if(!Number.isFinite(requestedDelay)||requestedDelay<0)throw new Error('Invalid request interval.');
        return Math.max(EDITION.minimumDelay,requestedDelay);
    }
    // Source: src/shared/core.js
    const TYPES = ['scavenge', 'loot_res', 'loot_vil'];
    const CATEGORY_NAMES = {scavenge:'scavenging', loot_res:'plundered resources', loot_vil:'villages plundered'};
    const MAX_DISCOVERY_PROBES = 30;
    const MAX_PAGES_PER_CATEGORY = 10000;
    const REQUEST_TIMEOUT_MS = 20000;
    const numericIDs=new Intl.Collator('en',{numeric:true});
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
    const PLAYER_SNAPSHOT_SCORES=['points','oda','odd','ods','odTotal'];
    const validSnapshotScore=value=>Number.isSafeInteger(value) && value>=0;
    function compareSnapshots(rows,previousRows) {
        const ranked=list=>{
            const sorted=[...list].sort((a,b)=>b.total-a.total||numericIDs.compare(String(a.id),String(b.id)));
            let rank=0;
            return sorted.map((row,index)=>{if(!index||row.total!==sorted[index-1].total)rank=index+1;return {...row,rank};});
        };
        const result={};
        for(const name of ['players','tribes']){
            const current=ranked(name==='players'?rows:aggregateTribes(rows)),previous=ranked(name==='players'?previousRows:aggregateTribes(previousRows));
            const old=new Map(previous.map(row=>[String(row.id),row]));
            result[name]=new Map(current.map(row=>{
                const id=String(row.id),before=old.get(id);
                if(!before) return [id,{isNew:true}];
                const changes={
                    isNew:false,totalDelta:row.total-before.total,lootDelta:row.loot-before.loot,
                    scavengeDelta:row.scavenge-before.scavenge,villagesDelta:row.villages-before.villages,
                    rankDelta:before.rank-row.rank
                };
                if(name==='players') {
                    for(const key of PLAYER_SNAPSHOT_SCORES) {
                        if(validSnapshotScore(row[key]) && validSnapshotScore(before[key])) changes[key+'Delta']=row[key]-before[key];
                    }
                }
                return [id,changes];
            }));
        }
        return result;
    }
    // Source: src/shared/parser.js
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
        const [header,...body] = table ? table.querySelectorAll('tr') : [];
        if (!header || header.children.length !== 5 || ![...header.children].every(cell=>cell.tagName==='TH')) {
            const error=new Error('Unsupported or unavailable ranking layout.');error.code='UNSUPPORTED_RANKING_LAYOUT';throw error;
        }
        if (!select) throw new Error(`${CATEGORY_NAMES[type]} ranking is unavailable on this world.`);
        const rows = [];
        for (const tr of body) {
            const cells = [...tr.children];
            // Unknown status messages must not replace a complete snapshot with an empty list.
            if (body.length===1 && cells.length===1 && cells[0].tagName==='TD' && cells[0].getAttribute('colspan')==='5' &&
                !cells[0].childElementCount && /^No (?:records|results|entries)(?: at this offset| found| available)?[.]?$/i.test(cells[0].textContent.trim())) continue;
            if (cells.length !== 5 || cells.some(cell=>cell.tagName!=='TD')) throw new Error('Unsupported ranking row.');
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
        const ordinal = rows.length > 0 && rows.every((row,i)=>row.sourceRank !== null && row.sourceRank === rows[0].sourceRank+i) && rows[0].sourceRank > 0;
        const actualOffset = ordinal ? rows[0].sourceRank-1 : null;
        const navigationOffset = probe && actualOffset !== null ? actualOffset : offset;
        const candidates = [];
        // Native pagination is the table immediately after the ranking, not page actions or quickbar links.
        const navigation = table.nextElementSibling;
        const hasNavigation = navigation?.tagName === 'TABLE' && !navigation.querySelector('form,input,select,textarea,button');
        if(rows.length && !hasNavigation) {
            const error=new Error('Unsupported or unavailable ranking navigation layout.');error.code='UNSUPPORTED_RANKING_LAYOUT';throw error;
        }
        const links = hasNavigation ? navigation.querySelectorAll('a[href]') : [];
        for (const a of links) {
            const href = a.getAttribute('href');
            const u = new URL(href, base);
            if (u.origin !== new URL(base).origin || !u.pathname.endsWith('/game.php') || u.searchParams.get('screen') !== 'ranking' || u.searchParams.get('mode') !== 'in_a_day' || u.searchParams.get('type') !== type) continue;
            const offsets = u.searchParams.getAll('offset');
            if (!offsets.length) continue;
            const target = Number(offsets[0]);
            if (offsets.length!==1 || !/^\d+$/.test(offsets[0]) || !Number.isSafeInteger(target)) {
                throw new Error(`Invalid ranking navigation offset [category=${type}; requested offset=${offset}].`);
            }
            if (target !== offset && target > navigationOffset) candidates.push(target);
        }
        // A validated empty category table is a boundary even with mechanical next links.
        if(!rows.length) return {rows,ordinal:false,actualOffset:null,next:null,empty:true};
        const nextOffset = candidates.length ? Math.min(...candidates) : null;
        const step=pageSize === null ? rows.length : pageSize;
        if (nextOffset !== null && (rows.length>step || nextOffset !== navigationOffset + step)) {
            const error=new Error(`Unsupported pagination gap [category=${type}; phase=${probe ? 'count-probe' : 'ranking-page'}; requested offset=${offset}; returned offset=${actualOffset === null ? 'unknown' : actualOffset}; rows=${rows.length}; next offset=${nextOffset}]; no complete ranking can be produced.`);
            error.code='UNSUPPORTED_RANKING_PAGINATION';throw error;
        }
        return {rows, ordinal, actualOffset, next: nextOffset === null ? null : gameURL(base, {screen:'ranking', mode:'in_a_day', type, offset:nextOffset})};
    }
    // Source: src/shared/requests.js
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
    function recoveryDelay(error,attempt,timedOut,now=Date.now()) {
        if(attempt>=2)return null;
        if(!timedOut&&error?.name!=='TypeError'&&!error?.transientResponse)return null;
        let retryAfter=0;
        const header=error?.transientResponse?.headers?.get?.('Retry-After');
        if(header){
            retryAfter=/^\d+(?:\.\d+)?$/.test(header.trim())?Number(header)*1000:Date.parse(header)-now;
            if(!Number.isFinite(retryAfter)||retryAfter>60000)return null;
        }
        return Math.max(1000*2**attempt,retryAfter,0);
    }
    function responseFailure(response,label) {
        const error=new Error(`${label} request failed (${response.status}).`);
        if([429,502,503,504].includes(response.status))error.transientResponse=response;
        return error;
    }
    // Source: src/shared/ranking.js
    async function loadRankings(options) {
        const {url, fetch: fetchPage, parseHTML, signal, onProgress = () => {}, onPreview, onFirstPage, includeVillages = true, concurrency = 3, delay: requestedDelay = 300, clock = () => performance.now(), wait = pause} = options;
        const delay=editionDelay(requestedDelay);
        if(!Number.isInteger(concurrency) || concurrency<1) throw new Error('Invalid ranking concurrency.');
        const controller=new AbortController(),runSignal=controller.signal;
        let failure=null;
        const stop=error=>{if(!failure) failure=error;controller.abort();};
        const cancel=()=>stop(new Error('Loading cancelled.'));
        if(signal) signal.addEventListener('abort',cancel,{once:true});
        if(signal?.aborted) cancel();
        let requests=0, overallPages=0, lastStartedAt=null, lastPreviewAt=null, lastPreviewPages=0,cooldownUntil=0;
        const states=TYPES.filter(type=>includeVillages || type!=='loot_vil').map(type=>({type,cache:new Map(),pending:new Map(),total:null,probes:0,pageSize:null,regular:false,discoveryReason:null,previewRows:new Map(),done:false,pages:0}));
        const overallTotal=()=>states.every(state=>state.total !== null) ? states.reduce((sum,state)=>sum+state.total,0) : null;
        const emit=(state,phase,pages=0,players=0)=>onProgress({phase,type:state.type,pages,totalPages:state.total,overallPages,overallTotalPages:overallTotal(),players,requests,discoveryReason:state.discoveryReason,categoryProgress:states.map(item=>({type:item.type,pages:item.pages,total:item.total,done:item.done})),unknownReasons:states.filter(item=>item.total === null && item.discoveryReason).map(item=>({type:item.type,...item.discoveryReason}))});
        // Preview rows are separate from traversal duplicate checks and are never definitive results.
        function emitPreview(force=false) {
            if(typeof onPreview !== 'function' || states.every(state=>state.done)) return;
            aborted(runSignal);
            const now=clock();
            if(!force && (overallPages-lastPreviewPages<10 || lastPreviewAt !== null && now-lastPreviewAt<1000)) return;
            const rows=combine(...TYPES.map(type=>[...(states.find(state=>state.type===type)?.previewRows.values() || [])]));
            for(const row of rows) {
                const known=TYPES.map(type=>{const state=states.find(item=>item.type===type);return Boolean(state && (state.done || state.previewRows.has(row.id)));});
                row.pending={scavenge:!known[0],loot:!known[1],villages:!known[2],total:!known[0] || !known[1]};
            }
            lastPreviewAt=now;lastPreviewPages=overallPages;
            onPreview({rows,complete:false,includeVillages,completedSources:Object.fromEntries(TYPES.map(type=>[type,states.find(state=>state.type===type)?.done || false])),loadedPages:overallPages,totalPages:overallTotal()});
        }
        const pageURL=(type,offset)=>gameURL(url,{screen:'ranking',mode:'in_a_day',type,offset});
        // All categories and lookahead pages share the start gate and response/body slots.
        // Larger opt-in pools divide a bounded window across the selected sources.
        const limit=Math.min(concurrency,EDITION.maximumConcurrency),lookaheadLimit=limit<=18?Math.min(limit,6):Math.ceil(limit/states.length),startQueue=[],outstanding=new Set();let starting=false,activeRequests=0;
        function scheduleStart(ticket,start) {
            return new Promise((resolve,reject)=>{startQueue.push({ticket,start,resolve,reject});pump();});
        }
        function pump() {
            if(runSignal.aborted){for(const entry of startQueue.splice(0))entry.reject(failure || new Error('Loading cancelled.'));return;}
            if(starting || activeRequests>=limit || !startQueue.length) return;
            starting=true;
            const required=startQueue.findIndex(entry=>entry.ticket.required);
            const [entry]=startQueue.splice(required<0?0:required,1);
            async function invoke() {
                aborted(runSignal);
                while(true) {
                    const remaining=Math.max(lastStartedAt===null?0:delay-(clock()-lastStartedAt),cooldownUntil-clock(),(entry.ticket.notBefore||0)-clock());
                    if(remaining<=0) break;
                    await wait(remaining,runSignal);
                    aborted(runSignal);
                }
                aborted(runSignal);
                entry.start();
            }
            invoke().then(entry.resolve,error=>{stop(error);entry.reject(error);}).finally(()=>{starting=false;pump();});
        }
        runSignal.addEventListener('abort',pump,{once:true});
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
        function request(state,offset,probe=false,lookahead=false) {
            aborted(runSignal);
            if(state.cache.has(offset)) return Promise.resolve(state.cache.get(offset));
            const previous=state.pending.get(offset);
            if(previous){if(!lookahead)previous.ticket.required=true;return previous.promise;}
            const ticket={required:!lookahead},promise=fetchRequest(state,offset,probe,ticket);
            state.pending.set(offset,{ticket,promise});outstanding.add(promise);
            const settled=()=>{state.pending.delete(offset);outstanding.delete(promise);};
            promise.then(settled,error=>{settled();stop(error);});
            return promise;
        }
        async function fetchRequest(state,offset,probe,ticket) {
            const next=pageURL(state.type,offset);
            let html;
            for(let attempt=0;;attempt++) {
            let requestController,timeout,responsePromise,response,slot=false,timedOut=false,retry=null,complete=false;
            const cancelRequest=()=>requestController.abort();
            try {
                await scheduleStart(ticket,()=>{
                    activeRequests++;slot=true;
                    requestController=new AbortController();
                    runSignal.addEventListener('abort',cancelRequest,{once:true});
                    timeout=setTimeout(()=>{timedOut=true;cancelRequest();},REQUEST_TIMEOUT_MS);
                    lastStartedAt=clock();requests++;
                    try{responsePromise=Promise.resolve(fetchPage(next,{credentials:'same-origin',signal:requestController.signal,redirect:'error'}));}catch(error){responsePromise=Promise.reject(error);}
                    responsePromise.catch(()=>{});
                });
                response=await responsePromise;
                if(!response.ok) throw responseFailure(response,'Ranking');
                if(response.url){let origin;try{origin=new URL(response.url).origin;}catch{throw new Error('Unexpected ranking redirect.');}if(origin!==new URL(url).origin)throw new Error('Unexpected ranking redirect.');}
                html=await response.text();
                complete=true;
            } catch(error) {
                retry=runSignal.aborted?null:recoveryDelay(error,attempt,timedOut);
                if(retry===null){stop(error);throw error;}
                ticket.notBefore=clock()+retry;
                if(error.transientResponse?.status===429||error.transientResponse?.headers?.get?.('Retry-After'))cooldownUntil=Math.max(cooldownUntil,ticket.notBefore);
            }
            finally {
                clearTimeout(timeout);
                runSignal.removeEventListener('abort',cancelRequest);
                if(!complete){requestController?.abort();try{await response?.body?.cancel?.();}catch{}}
                if(slot){activeRequests--;pump();}
            }
            if(retry===null)break;
            }
            aborted(runSignal);
            let parsed,document;
            try {document=parseHTML(html);parsed=parsePage(document,next,state.type,probe,state.pageSize);}
            catch(error) {
                if(error.code === 'UNSUPPORTED_RANKING_LAYOUT') error.message += ` [category=${state.type}; phase=${probe ? 'count-probe' : 'ranking-page'}; requested offset=${offset}]`;
                // Optional count probes may encounter unsupported navigation beyond the real list.
                // Keep the denominator unknown; ordinary collection errors remain fatal.
                if(probe && ['UNSUPPORTED_RANKING_LAYOUT','UNSUPPORTED_RANKING_PAGINATION'].includes(error.code)) return {unsupported:true,reason:error.code};
                throw error;
            }
            if(offset===0 && (!parsed.ordinal || parsed.actualOffset===0) && typeof onFirstPage==='function') {
                try {onFirstPage({type:state.type,document});}
                catch(_) { /* Optional personal statistics must not change complete ranking results. */ }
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
            state.regular=true;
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
            const lists=new Map();
            await phase(async state=>{
                // A ready category can collect while another is still discovering its count.
                await discover(state);
                const rows=[],players=new Set(),visited=new Set();
                let next=pageURL(state.type,0),pages=0,previousShort=false,lastRank=null;
                while(next) {
                    aborted(runSignal);
                    if(visited.has(next) || visited.size>=MAX_PAGES_PER_CATEGORY) throw new Error('Repeated or excessive ranking pages.');
                    visited.add(next);
                    const offset=Number(new URL(next).searchParams.get('offset'));
                    const required=request(state,offset);
                    // Bound lookahead by both a verified regular layout and the current count hint.
                    // Results are only consumed through the native chain below, in order.
                    if(state.regular && state.total !== null && limit>1) {
                        for(let ahead=1;ahead<lookaheadLimit;ahead++) {
                            const page=offset/state.pageSize+ahead;
                            if(page>=state.total || page>=MAX_PAGES_PER_CATEGORY)break;
                            request(state,page*state.pageSize,false,true);
                        }
                    }
                    const parsed=await required;
                    // A dense ranking can trail the row index after a tie, even on a page of distinct ranks.
                    const previousRank=rows.at(-1)?.sourceRank,firstRank=parsed.rows[0]?.sourceRank;
                    const followsTie=previousRank!=null && firstRank!=null && !players.has(parsed.rows[0].id) &&
                        (firstRank===previousRank || previousRank<rows.length && firstRank===previousRank+1);
                    if(parsed.ordinal && parsed.actualOffset!==offset && !followsTie)throw new Error(`Ranking returned a different page position [category=${state.type}; requested offset=${offset}; returned offset=${parsed.actualOffset}]; no complete ranking can be produced.`);
                    if(!parsed.next) {
                        // Later pages may finish after this apparent end. Check all evidence before declaring completion.
                        if(state.pending.size) await Promise.all([...state.pending.values()].map(entry=>entry.promise));
                        aborted(runSignal);
                        for(const [position,page] of state.cache) {
                            if(position>offset && page.rows.length) {
                                throw new Error(`Incomplete ranking [category=${state.type}; end offset=${offset}; later records at offset=${position}].`);
                            }
                        }
                    }
                    // Empty boundary probes are not extra loaded record pages.
                    if(parsed.empty && pages>0) {state.total=pages;state.discoveryReason=null;state.done=true;emit(state,'load',pages,rows.length);emitPreview(true);break;}
                    if(previousShort && !parsed.empty) throw new Error(`Incomplete source page followed by records [category=${state.type}; phase=ranking-page; offset=${offset}]; no complete ranking can be produced.`);
                    for(const row of parsed.rows) {
                        if(players.has(row.id)) throw new Error('Repeated player across ranking pages; reload once the rankings settle.');
                        // Unknown labels are allowed. A known rank cannot decrease or exceed its row number,
                        // even when ties or missing labels prevent inferring a page offset.
                        if(row.sourceRank!==null) {
                            if(row.sourceRank<1 || row.sourceRank>rows.length+1 || lastRank!==null && row.sourceRank<lastRank) {
                                throw new Error(`Ranking position gap [category=${state.type}; offset=${offset}; row=${rows.length+1}; rank=${row.sourceRank}].`);
                            }
                            lastRank=row.sourceRank;
                        }
                        players.add(row.id);rows.push(row);
                        if(typeof onPreview === 'function') state.previewRows.set(row.id,row);
                    }
                    if(!parsed.rows.length && parsed.next) throw new Error('Empty page with more ranking pages.');
                    next=parsed.next;
                    // A newer positive next link may contradict an earlier empty discovery probe.
                    // Recheck that boundary instead of silently truncating a growing ranking.
                    if(next && state.cache.get(Number(new URL(next).searchParams.get('offset')))?.empty)state.cache.delete(Number(new URL(next).searchParams.get('offset')));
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
            while(outstanding.size)await Promise.allSettled([...outstanding]);
            if(failure)throw failure;
            aborted(runSignal);
            return combine(...TYPES.map(type=>lists.get(type) || []));
        } catch(error) {
            stop(error);
            while(outstanding.size)await Promise.allSettled([...outstanding]);
            throw failure || error;
        } finally {
            if(signal) signal.removeEventListener('abort',cancel);
            runSignal.removeEventListener('abort',pump);
        }
    }
    // Source: src/shared/cache.js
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
        // Legacy snapshots and unavailable exports may lack individual scores. Zero is a valid observation.
        function playerScores(row) {
            const scores={};
            for(const key of PLAYER_SNAPSHOT_SCORES) {
                const value=row[key];
                scores[key]=validSnapshotScore(value) ? value : null;
            }
            return scores;
        }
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
                return {id:row.id,name:row.name,...playerScores(row),classes,tribe,href:gameURL(base,{screen:'info_player',id:row.id}),scavenge:row.scavenge,loot:row.loot,villages:row.villages,total,scavengeDate:row.scavengeDate,lootDate:row.lootDate,villagesDate:row.villagesDate};
            }).sort((a,b)=>b.total-a.total || numericIDs.compare(a.id,b.id));
            result.forEach((row,index)=>{row.rank=index && row.total===result[index-1].total ? result[index-1].rank : index+1;});
            return result;
        }
        const validTime=value=>Number.isSafeInteger(value) && value>0 && !Number.isNaN(new Date(value).getTime());
        const publicRecords=rows=>rows.map(row=>({id:row.id,name:row.name,...playerScores(row),classes:row.classes,tribe:row.tribe ? {id:row.tribe.id,name:row.tribe.name} : null,scavenge:row.scavenge,loot:row.loot,villages:row.villages,total:row.total,scavengeDate:row.scavengeDate,lootDate:row.lootDate,villagesDate:row.villagesDate}));
        function normalizedSnapshot(snapshot,base,world,includeVillages) {
            if(!snapshot || snapshot.schema!==schema || snapshot.complete!==true || snapshot.world!==world || !validTime(snapshot.loadedAt))return undefined;
            if((snapshot.includeVillages===undefined?true:snapshot.includeVillages)!==includeVillages)return undefined;
            try{return {rows:normalizeRows(snapshot.rows,base),loadedAt:snapshot.loadedAt,includeVillages};}catch{return undefined;}
        }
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
                    const request=operation(tx.objectStore(storeName),result=>{value=result;},error=>{failure=error;tx.abort();});
                    if(request){request.onsuccess=()=>{value=request.result;};request.onerror=()=>{failure=request.error;};}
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
                const current=normalizedSnapshot(snapshot,base,world,includeVillages);
                if(!current)return null;
                const previous=normalizedSnapshot(snapshot.previous,base,world,includeVillages);
                return previous?{...current,previous}:current;
            },
            async write(base,rows,loadedAt,options) {
                aborted(options?.signal);
                if(options?.complete!==true) throw new Error('Only a complete ranking snapshot can be cached.');
                if(!validTime(loadedAt)) throw new Error('Invalid ranking cache load time.');
                const includeVillages=options.includeVillages===undefined ? true : options.includeVillages;
                if(typeof includeVillages!=='boolean') throw new Error('Invalid ranking cache mode.');
                const world=worldFor(base),key=includeVillages ? world : world+'|resources',normalized=normalizeRows(rows,base);
                const records=publicRecords(normalized);
                return transaction('readwrite',(store,setResult,fail)=>{
                    const read=store.get(key);
                    read.onsuccess=()=>{
                        try{
                            const previous=normalizedSnapshot(read.result,base,world,includeVillages);
                            const storedPrevious=previous?{schema,world,complete:true,loadedAt:previous.loadedAt,includeVillages,rows:publicRecords(previous.rows)}:undefined;
                            const snapshot={schema,world,complete:true,loadedAt,includeVillages,rows:records};
                            if(storedPrevious)snapshot.previous=storedPrevious;
                            const write=store.put(snapshot,key);
                            write.onsuccess=()=>setResult({previous});
                        }catch(error){fail(error);}
                    };
                },options.signal);
            }
        };
    }
    // Source: src/shared/today.js
    function formatDuration(milliseconds) {
        const seconds=Math.round(Math.max(0,milliseconds)/100)/10;
        const minutes=Math.floor(seconds/60);
        return minutes ? `${minutes}m ${(seconds-minutes*60).toFixed(1)}s` : `${seconds.toFixed(1)}s`;
    }
    function parsePersonalToday(document,type) {
        if(!TYPES.includes(type))throw new Error('Unsupported personal category.');
        if(document.querySelector('#bot_check, #bot_protection, .g-recaptcha, iframe[src*="captcha"], #login_form, input[type="password"], .error_box'))throw new Error('Today values unavailable: game returned a login, verification or error page.');
        const select=[...document.querySelectorAll('select')].find(el=>el.querySelector('option[value="scavenge"], option[value="loot_res"], option[value="loot_vil"]'));
        if(!select||select.value!==type)throw new Error('Today values unavailable: wrong resource category.');
        const table=document.querySelector('#in_a_day_ranking_table'),candidates=[];
        if(!table||table.querySelectorAll('tr:first-child th').length!==5)throw new Error('Today values unavailable: own current-day score is missing.');
        // A personal-best notice may share the score paragraph or follow it.
        // Stay in the adjacent paragraph region; never search historical rows.
        let paragraph=table.previousElementSibling;
        for(let siblings=0;paragraph&&siblings<8;siblings++,paragraph=paragraph.previousElementSibling) {
            if(paragraph.tagName==='BR')continue;
            if(paragraph.tagName!=='P'||paragraph.querySelector('select, table, form, h1, h2, h3, h4, h5, h6'))break;
            if(!(select.compareDocumentPosition(paragraph)&4))break;
            const scores=[...paragraph.querySelectorAll(':scope > b')],score=scores[0];
            if(!score||score!==paragraph.firstElementChild) {
                if(/\p{L}[^：:]*[：:]/u.test(paragraph.textContent))throw new Error('Today values unavailable: own current-day score is missing or ambiguous.');
                continue;
            }
            let prefix='';
            for(const node of paragraph.childNodes){if(node===score)break;prefix+=node.textContent;}
            if(!/\p{L}/u.test(prefix)||/\p{N}/u.test(prefix)||!/[：:]\s*$/.test(prefix))continue;
            if(scores.length!==1)throw new Error('Today values unavailable: own current-day score is ambiguous.');
            candidates.push(score);
        }
        if(candidates.length!==1)throw new Error('Today values unavailable: own current-day score is missing or ambiguous.');
        const score=candidates[0];
        const dateText=document.querySelector('#serverDate')?.textContent.trim(),timeText=document.querySelector('#serverTime')?.textContent.trim();
        const match=/^(\d{1,2})([./])(\d{1,2})\2(\d{4})$/.exec(dateText||'');
        // Raw responses may use H:mm:ss before the game's clock script pads the hour.
        const timeMatch=/^([01]?\d|2[0-3]):([0-5]\d):([0-5]\d)$/.exec(timeText||'');
        if(!match||!timeMatch){
            const diagnostic=value=>value===undefined?'missing':value===''?'empty':value.length<=48&&/^[\d\s./:\-]+$/.test(value)?value:'unsupported text';
            throw new Error(`Today values unavailable: unsupported server date or time (date="${diagnostic(dateText)}", time="${diagnostic(timeText)}").`);
        }
        const time=timeMatch[1].padStart(2,'0')+':'+timeMatch[2]+':'+timeMatch[3];
        const day=Number(match[1]),month=Number(match[3]),year=Number(match[4]),date=new Date(Date.UTC(year,month-1,day));
        if(year<1970||date.getUTCFullYear()!==year||date.getUTCMonth()!==month-1||date.getUTCDate()!==day)throw new Error('Today values unavailable: invalid server date.');
        return {type,value:parseScore(score.textContent),date:`${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`,time};
    }
    function validatePersonalTodayPart(part,type) {
        if(!TYPES.includes(type)||!part||part.type!==type||!Number.isSafeInteger(part.value)||part.value<0||typeof part.date!=='string'||typeof part.time!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(part.date)||!/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(part.time))throw new Error('Invalid initial personal today value.');
        const [year,month,day]=part.date.split('-').map(Number),date=new Date(Date.UTC(year,month-1,day));
        if(year<1970||date.getUTCFullYear()!==year||date.getUTCMonth()!==month-1||date.getUTCDate()!==day)throw new Error('Invalid initial personal today date.');
        return {type,value:part.value,date:part.date,time:part.time};
    }
    function pairPersonalToday(values) {
        if(TYPES.some(type=>!values.has(type)))throw new Error('Today values unavailable: all three categories are required.');
        const [scavenge,loot,villages]=TYPES.map(type=>validatePersonalTodayPart(values.get(type),type));
        if(scavenge.date!==loot.date||scavenge.date!==villages.date)throw new Error('Today values unavailable: server day changed between reads. Refresh today again.');
        const total=scavenge.value+loot.value;
        if(!Number.isSafeInteger(total))throw new Error('Today resource total exceeds the supported integer range.');
        const times=[scavenge.time,loot.time,villages.time].sort();
        return {scavenge:scavenge.value,loot:loot.value,villages:villages.value,total,date:scavenge.date,time:times[0]===times[2]?times[0]:times[0]+'–'+times[2]};
    }
    async function loadPersonalToday(options) {
        const {url,fetch:fetchPage,parseHTML,signal,initialValues,clock=()=>performance.now(),wait=pause,delay:requestedDelay=300}=options;
        const delay=editionDelay(requestedDelay);
        aborted(signal);
        if(initialValues!==undefined&&!(initialValues instanceof Map))throw new Error('Invalid initial personal today values.');
        const values=new Map([...(initialValues||[])].map(([type,part])=>[type,validatePersonalTodayPart(part,type)]));let lastStartedAt=null,cooldownUntil=0;
        if(new Set([...values.values()].map(part=>part.date)).size>1)throw new Error('Today values unavailable: initial server days differ.');
        const controller=new AbortController(),runSignal=controller.signal;
        let failure=null,startGate=Promise.resolve();
        const stop=error=>{if(!failure)failure=error;controller.abort();};
        const cancel=()=>stop(new Error('Loading cancelled.'));
        signal?.addEventListener('abort',cancel,{once:true});
        if(signal?.aborted)cancel();
        // There are at most three missing categories. Only starts are serialized;
        // all response bodies can overlap while retaining the shared start interval.
        const jobs=TYPES.filter(type=>!values.has(type)).map(async type=>{
            let html,notBefore=0;
            try{
                for(let attempt=0;;attempt++){
                let requestController,timeout,responsePromise,response,timedOut=false,retry=null,complete=false;
                const cancelRequest=()=>requestController.abort();
                const start=startGate.then(async()=>{
                    aborted(runSignal);
                    while(true){const remaining=Math.max(lastStartedAt===null?0:delay-(clock()-lastStartedAt),cooldownUntil-clock(),notBefore-clock());if(remaining<=0)break;await wait(remaining,runSignal);aborted(runSignal);}
                    aborted(runSignal);
                    requestController=new AbortController();runSignal.addEventListener('abort',cancelRequest,{once:true});
                    timeout=setTimeout(()=>{timedOut=true;cancelRequest();},REQUEST_TIMEOUT_MS);
                    const next=gameURL(url,{screen:'ranking',mode:'in_a_day',type,offset:0});
                    lastStartedAt=clock();
                    try{responsePromise=Promise.resolve(fetchPage(next,{credentials:'same-origin',redirect:'error',cache:'no-store',signal:requestController.signal}));}catch(error){responsePromise=Promise.reject(error);}
                    responsePromise.catch(()=>{});
                });
                startGate=start;
                try{
                    await start;
                    response=await responsePromise;
                    if(!response.ok)throw responseFailure(response,'Today');
                    if(response.url){let origin;try{origin=new URL(response.url).origin;}catch{throw new Error('Unexpected today ranking redirect.');}if(origin!==new URL(url).origin)throw new Error('Unexpected today ranking redirect.');}
                    html=await response.text();
                    complete=true;
                }catch(error){
                    retry=runSignal.aborted?null:recoveryDelay(error,attempt,timedOut);
                    if(retry===null){stop(error);throw error;}
                    notBefore=clock()+retry;
                    if(error.transientResponse?.status===429||error.transientResponse?.headers?.get?.('Retry-After'))cooldownUntil=Math.max(cooldownUntil,notBefore);
                }
                finally{clearTimeout(timeout);runSignal.removeEventListener('abort',cancelRequest);if(!complete){requestController?.abort();try{await response?.body?.cancel?.();}catch{}}}
                if(retry===null)break;
                }
                aborted(runSignal);values.set(type,parsePersonalToday(parseHTML(html),type));
            }catch(error){stop(error);throw error;}
        });
        try{
            await Promise.allSettled(jobs);
            if(failure)throw failure;
            aborted(runSignal);return pairPersonalToday(values);
        }finally{signal?.removeEventListener('abort',cancel);}
    }
    // Source: src/shared/continents.js
    const continentMaximumBytes=100*1024*1024,continentMaximumRows=1000000;
    const continentId=value=>typeof value==='string' && /^[1-9]\d{0,29}$/.test(value);
    function continentAborted(signal) {
        if(signal?.aborted) throw new Error('Map operation cancelled.');
    }
    function continentWorld(base) {
        const url=new URL(base);
        if(!['https:','http:'].includes(url.protocol) || url.username || url.password) throw new Error('Invalid continent world.');
        return url.origin;
    }
    const villageContinent=(x,y)=>String(10*Math.floor(y/100)+Math.floor(x/100)).padStart(2,'0');
    const validPosition=value=>Number.isInteger(value) && value>=0 && value<1000000;
    function parseContinentVillages(text) {
        if(typeof text!=='string' || !text.length || text.length>continentMaximumBytes || /[<>\u0000]/.test(text)) throw new Error('Invalid or oversized village export.');
        const rows=text.replace(/\r\n/g,'\n').split('\n');
        if(rows[rows.length-1]==='') rows.pop();
        if(!rows.length || rows.length>continentMaximumRows) throw new Error('Invalid village export size.');
        const villages=new Set(),continents=new Set(),players=Object.create(null),positions=Object.create(null);
        const occupied=new Uint8Array(1000000);
        for(const row of rows) {
            if(row.length>8192) throw new Error('Village export row is too large.');
            const fields=row.split(',');
            if(fields.length!==7) throw new Error('Invalid or truncated village export row.');
            const [id,name,x,y,player,points,rank]=fields;
            if(!continentId(id) || villages.has(id) || !name || name.length>4096 ||
                !/^(?:0|[1-9]\d{0,2})$/.test(x) || !/^(?:0|[1-9]\d{0,2})$/.test(y) ||
                !(player==='0' || continentId(player)) ||
                !/^(?:0|[1-9]\d*)$/.test(points) || !Number.isSafeInteger(Number(points)) ||
                !/^(?:0|[1-9]\d*)$/.test(rank) || !Number.isSafeInteger(Number(rank)) ||
                /[\r\n\t]/.test(name)) throw new Error('Invalid or duplicate village export row.');
            villages.add(id);
            // Both axes are in [0,999]. Store only the packed position for each owned village.
            const position=Number(x)*1000+Number(y);
            if(occupied[position]) throw new Error('Duplicate village position.');
            occupied[position]=1;
            const continent=villageContinent(Number(x),Number(y));
            continents.add(continent);
            if(player!=='0') {
                (players[player] ??= new Set()).add(continent);
                (positions[player] ??= []).push(position);
            }
        }
        const memberships=Object.create(null);
        for(const player of Object.keys(players)) memberships[player]=[...players[player]].sort();
        return {continents:[...continents].sort(),players:memberships,positions};
    }
    function nearestVillageDistances(index,x,y) {
        const distances=new Map();
        const axis=value=>typeof value==='string' && /^\d{1,3}$/.test(value) ? Number(value) : value;
        const originX=axis(x),originY=axis(y);
        if(!index?.positions || !Number.isInteger(originX) || originX<0 || originX>999 ||
            !Number.isInteger(originY) || originY<0 || originY>999) return distances;
        for(const id of Object.keys(index.positions)) {
            const villages=index.positions[id];
            if(!continentId(id) || !Array.isArray(villages)) continue;
            let nearest=Infinity;
            for(const position of villages) {
                if(!validPosition(position)) {nearest=Infinity;break;}
                const dx=Math.floor(position/1000)-originX,dy=position%1000-originY;
                nearest=Math.min(nearest,dx*dx+dy*dy);
            }
            if(nearest!==Infinity) distances.set(id,Math.sqrt(nearest));
        }
        return distances;
    }
    function loadContinents(options) {
        return loadMapExport(options,'/map/village.txt',parseContinentVillages);
    }
    async function loadMapExport({url,fetch,signal,timeoutMs=20000},expectedPath,parse) {
        const target=new URL(url);
        continentWorld(url);
        if(target.pathname!==expectedPath || target.search || target.hash || typeof fetch!=='function' ||
            !Number.isSafeInteger(timeoutMs) || timeoutMs<=0) throw new Error('Invalid map request.');
        continentAborted(signal);
        const controller=new AbortController();
        let timer,reader,stopped=false,rejectStopped;
        const stopPromise=new Promise((_,reject)=>{rejectStopped=reject;});
        const stop=error=>{
            if(stopped)return;
            stopped=true;controller.abort();
            if(reader) Promise.resolve(reader.cancel()).catch(()=>{});
            rejectStopped(error);
        };
        const cancel=()=>stop(new Error('Map operation cancelled.'));
        signal?.addEventListener('abort',cancel,{once:true});
        timer=setTimeout(()=>stop(new Error('Map request timed out.')),timeoutMs);
        const read=async()=>{
            const response=await fetch(target.href,{credentials:'same-origin',cache:'no-store',redirect:'error',signal:controller.signal});
            continentAborted(controller.signal);
            if(!response.ok || response.status!==200 || response.headers?.get('content-range') || response.redirected || !response.url || new URL(response.url).href!==target.href ||
                /html/i.test(response.headers?.get('content-type')||'')) throw new Error('Invalid map export response.');
            const length=response.headers?.get('content-length');
            if(length && (!/^\d+$/.test(length) || Number(length)>continentMaximumBytes)) throw new Error('Map export is too large.');
            let text='';
            if(response.body?.getReader) {
                reader=response.body.getReader();
                const decoder=new TextDecoder('utf-8',{fatal:true});
                let size=0;
                try {
                    while(true) {
                        continentAborted(controller.signal);
                        const chunk=await reader.read();
                        continentAborted(controller.signal);
                        if(chunk.done)break;
                        size+=chunk.value.byteLength;
                        if(size>continentMaximumBytes) throw new Error('Map export is too large.');
                        text+=decoder.decode(chunk.value,{stream:true});
                    }
                    text+=decoder.decode();
                } catch(error) {
                    Promise.resolve(reader.cancel()).catch(()=>{});
                    throw error;
                } finally {reader.releaseLock?.();}
            } else text=await response.text();
            continentAborted(controller.signal);
            return parse(text);
        };
        try {return await Promise.race([read(),stopPromise]);}
        finally {clearTimeout(timer);signal?.removeEventListener('abort',cancel);}
    }
    function normalizeContinentIndex(index) {
        const list=(value,allowed)=>{
            if(!Array.isArray(value) || !value.length || value.length>100) throw new Error('Invalid continent memberships.');
            let previous='';
            return Array.from(value,item=>{
                if(typeof item!=='string' || !/^\d{2}$/.test(item) || item<=previous || (allowed && !allowed.has(item))) throw new Error('Invalid continent memberships.');
                previous=item;return item;
            });
        };
        if(!index || typeof index!=='object') throw new Error('Invalid continent index.');
        const continents=list(index.continents),allowed=new Set(continents),players=Object.create(null);
        if(!index.players || typeof index.players!=='object' || Array.isArray(index.players)) throw new Error('Invalid continent players.');
        const ids=Object.keys(index.players);
        if(ids.length>continentMaximumRows) throw new Error('Too many continent players.');
        for(const id of ids) {
            if(!continentId(id)) throw new Error('Invalid continent player ID.');
            players[id]=list(index.players[id],allowed);
        }
        // Existing membership-only snapshots still provide filters until a fresh map is loaded.
        if(index.positions===undefined) return {continents,players};
        if(!index.positions || typeof index.positions!=='object' || Array.isArray(index.positions) ||
            Object.keys(index.positions).length!==ids.length) throw new Error('Invalid village positions.');
        const positions=Object.create(null),occupied=new Uint8Array(1000000);
        let count=0;
        for(const id of ids) {
            const values=index.positions[id];
            if(!Object.hasOwn(index.positions,id) || !Array.isArray(values) || !values.length ||
                count+values.length>continentMaximumRows) throw new Error('Invalid player village positions.');
            count+=values.length;
            const memberships=new Set();
            positions[id]=Array.from(values,position=>{
                if(!validPosition(position) || occupied[position]) throw new Error('Invalid or duplicate village position.');
                occupied[position]=1;
                memberships.add(villageContinent(Math.floor(position/1000),position%1000));
                return position;
            });
            if(memberships.size!==players[id].length || players[id].some(value=>!memberships.has(value))) {
                throw new Error('Village positions disagree with continent memberships.');
            }
        }
        return {continents,players,positions};
    }
    function createContinentCache(window) {
        const databaseName='sg-combined-continent-cache',storeName='snapshots';
        function snapshotFor(value,world) {
            if(!value || value.schema!==1 || value.world!==world || !Number.isSafeInteger(value.loadedAt) ||
                value.loadedAt<=0 || Number.isNaN(new Date(value.loadedAt).getTime())) throw new Error('Invalid continent cache snapshot.');
            return {schema:1,world,loadedAt:value.loadedAt,...normalizeContinentIndex(value)};
        }
        function open(signal) {
            return new Promise((resolve,reject)=>{
                let finished=false,timer,opened;
                const finish=(error,db)=>{
                    if(finished){db?.close();return;}
                    finished=true;window.clearTimeout(timer);signal?.removeEventListener('abort',cancel);
                    if(error){opened?.close();reject(error);}else resolve(db);
                };
                const cancel=()=>finish(new Error('Continent cache operation cancelled.'));
                try {
                    continentAborted(signal);
                    if(!window.indexedDB) throw new Error('Continent cache storage is unavailable.');
                    signal?.addEventListener('abort',cancel,{once:true});
                    timer=window.setTimeout(()=>finish(new Error('Continent cache storage timed out.')),3000);
                    const request=window.indexedDB.open(databaseName,1);
                    request.onblocked=()=>finish(new Error('Continent cache storage is blocked.'));
                    request.onerror=()=>finish(request.error || new Error('Continent cache could not open.'));
                    request.onupgradeneeded=()=>{
                        if(finished){request.transaction?.abort();return;}
                        opened=request.result;
                        try {if(!opened.objectStoreNames.contains(storeName)) opened.createObjectStore(storeName);}
                        catch(error){request.transaction?.abort();finish(error);}
                    };
                    request.onsuccess=()=>{opened=request.result;opened.onversionchange=()=>opened.close();finish(null,opened);};
                }catch(error){finish(error);}
            });
        }
        async function transaction(mode,key,value,signal) {
            const db=await open(signal);
            return new Promise((resolve,reject)=>{
                let tx,result,failure,timer,finished=false;
                const finish=error=>{
                    if(finished)return;
                    finished=true;window.clearTimeout(timer);signal?.removeEventListener('abort',cancel);db.close();
                    if(error)reject(error);else resolve(result);
                };
                const abort=error=>{failure=error;try{tx.abort();}catch(_){finish(error);}};
                const cancel=()=>abort(new Error('Continent cache operation cancelled.'));
                try {
                    continentAborted(signal);
                    tx=db.transaction(storeName,mode);
                    tx.oncomplete=()=>finish();
                    tx.onerror=()=>{failure=tx.error || failure;};
                    tx.onabort=()=>finish(failure || tx.error || new Error('Continent cache transaction aborted.'));
                    signal?.addEventListener('abort',cancel,{once:true});
                    timer=window.setTimeout(()=>abort(new Error('Continent cache transaction timed out.')),3000);
                    const request=mode==='readonly'?tx.objectStore(storeName).get(key):tx.objectStore(storeName).put(value,key);
                    request.onsuccess=()=>{result=mode==='readonly'?request.result:value;};
                    request.onerror=()=>{failure=request.error;};
                }catch(error){if(tx)abort(error);else finish(error);}
            });
        }
        return {
            async read(base) {
                const world=continentWorld(base),saved=await transaction('readonly',world);
                if(!saved)return null;
                try{return snapshotFor(saved,world);}catch(_){return null;}
            },
            async write(base,index,loadedAt,{signal}={}) {
                continentAborted(signal);
                const world=continentWorld(base),{continents,players,positions}=index;
                const snapshot=snapshotFor({schema:1,world,loadedAt,continents,players,positions},world);
                return transaction('readwrite',world,snapshot,signal);
            }
        };
    }
    // Source: src/shared/points.js
    // Public player.txt fields are ID, encoded name, tribe ID, village count, points and rank.
    // Keep only string IDs and points. An absent ID is distinct from a recorded zero.
    function parsePlayerPoints(text) {
        if(typeof text!=='string' || !text.length || text.length>continentMaximumBytes || /[<>\u0000]/.test(text)) throw new Error('Invalid or oversized player export.');
        const rows=text.replace(/\r\n/g,'\n').split('\n');
        if(rows[rows.length-1]==='') rows.pop();
        if(!rows.length || rows.length>continentMaximumRows) throw new Error('Invalid player export size.');
        const points=new Map();
        const validCount=value=>/^(?:0|[1-9]\d*)$/.test(value) && Number.isSafeInteger(Number(value));
        for(const row of rows) {
            if(row.length>8192) throw new Error('Player export row is too large.');
            const fields=row.split(',');
            if(fields.length!==6) throw new Error('Invalid or truncated player export row.');
            const [id,name,tribe,villages,score,rank]=fields;
            if(!continentId(id) || points.has(id) || !name.trim() || name.length>4096 || /[\r\n\t]/.test(name) ||
                !(tribe==='0' || continentId(tribe)) || !validCount(villages) || !validCount(score) || !validCount(rank)) {
                throw new Error('Invalid or duplicate player export row.');
            }
            points.set(id,Number(score));
        }
        return points;
    }
    function loadPlayerPoints(options) {
        return loadMapExport(options,'/map/player.txt',parsePlayerPoints);
    }
    // Source: src/shared/defeated.js
    // Each public player ranking publishes its own cumulative score, including the total.
    const DEFEATED_PATHS=Object.freeze({
        oda:'/map/kill_att.txt',
        odd:'/map/kill_def.txt',
        ods:'/map/kill_sup.txt',
        odTotal:'/map/kill_all.txt'
    });
    function parseDefeated(text) {
        if(typeof text!=='string' || !text.length || text.length>continentMaximumBytes) throw new Error('Invalid or oversized opponents defeated export.');
        const rows=text.replace(/\r\n/g,'\n').split('\n');
        if(rows[rows.length-1]==='') rows.pop();
        if(!rows.length || rows.length>continentMaximumRows) throw new Error('Invalid opponents defeated export size.');
        const scores=new Map();
        for(const row of rows) {
            // Fields are rank, player ID and score. Only the player ID joins the resource ranking.
            const match=/^([1-9]\d{0,15}),([1-9]\d{0,29}),(0|[1-9]\d{0,15})$/.exec(row);
            if(!match || !Number.isSafeInteger(Number(match[1])) || !Number.isSafeInteger(Number(match[3])) || scores.has(match[2])) {
                throw new Error('Invalid or duplicate opponents defeated export row.');
            }
            scores.set(match[2],Number(match[3]));
        }
        return scores;
    }
    async function loadDefeated(options) {
        const {field}=options;
        if(typeof field!=='string' || !Object.hasOwn(DEFEATED_PATHS,field)) throw new Error('Unknown opponents defeated category.');
        return loadMapExport(options,DEFEATED_PATHS[field],parseDefeated);
    }
    // Source: src/shared/details.js
    // The value belongs to the currently visible game page, never to a stored snapshot.
    function showPagePoints(window,panel,element) {
        const document=window.document;
        const native=document.getElementById('rank_points');
        const update=()=>{
            let value;
            try {
                value=native?parseScore(native.textContent):window.game_data?.player?.points;
            } catch {value=null;}
            element.hidden=!validSnapshotScore(value);
            element.replaceChildren();
            if(element.hidden)return;
            const label=document.createElement('span');
            label.textContent='Points · ';
            element.setAttribute('aria-label','Your points on the current page: '+value.toLocaleString());
            element.append(label,value.toLocaleString());
        };
        update();
        if(!native||!window.MutationObserver)return;
        // Observe only the game's points label and this panel's lifetime. No polling.
        const observer=new window.MutationObserver(()=>{
            if(!panel.isConnected||!native.isConnected){observer.disconnect();element.hidden=true;return;}
            update();
        });
        observer.observe(native,{subtree:true,characterData:true,childList:true});
        observer.observe(panel.parentNode,{childList:true});
    }

    // One text-only tooltip outside the horizontally scrolling table serves all record values.
    function createRecordDates(window,panel) {
        const document=window.document,tip=document.createElement('span');
        tip.dataset.role='record-date';tip.id='sg-record-date';tip.setAttribute('role','tooltip');
        tip.style.cssText='position:fixed;z-index:100000;max-width:min(24em,90vw);box-sizing:border-box;padding:5px 8px;background:#3a2617;color:#fff4d6;border:1px solid #816441;border-radius:4px;box-shadow:0 2px 6px #0004;pointer-events:none;overflow-wrap:anywhere;';
        tip.hidden=true;panel.append(tip);
        let target=null;
        const dismiss=event=>{if(!target?.contains(event.target))hide();};
        const escape=event=>{if(event.key==='Escape')hide();};
        function hide(){
            if(!target)return;
            target.removeAttribute('aria-describedby');target=null;tip.hidden=true;tip.textContent='';
            document.removeEventListener('pointerdown',dismiss,true);
            document.removeEventListener('keydown',escape,true);
            window.removeEventListener('scroll',hide,true);
            window.removeEventListener('resize',hide);
        }
        function show(button){
            if(target===button)return;
            hide();target=button;
            tip.textContent=button.dataset.recordDate;tip.hidden=false;
            button.setAttribute('aria-describedby',tip.id);
            const rect=button.getBoundingClientRect();
            const left=Math.max(4,Math.min(rect.left+(rect.width-tip.offsetWidth)/2,window.innerWidth-tip.offsetWidth-4));
            const top=rect.top>=tip.offsetHeight+6?rect.top-tip.offsetHeight-5:rect.bottom+5;
            tip.style.left=left+'px';tip.style.top=Math.max(4,Math.min(top,window.innerHeight-tip.offsetHeight-4))+'px';
            document.addEventListener('pointerdown',dismiss,true);
            document.addEventListener('keydown',escape,true);
            window.addEventListener('scroll',hide,true);
            window.addEventListener('resize',hide);
        }
        function attach(cell,label,date){
            if(!date||date==='—')return;
            const button=document.createElement('button');
            button.type='button';button.dataset.recordDate=label+' · '+date;
            button.textContent=cell.textContent;
            button.setAttribute('aria-label',label+' '+cell.textContent+' · '+date);
            button.style.cssText='background:none;border:0;padding:0;margin:0;color:inherit;font:inherit;text-decoration:underline dotted;text-underline-offset:3px;cursor:help;';
            button.onmouseenter=button.onfocus=button.onclick=()=>show(button);
            button.onmouseleave=button.onblur=()=>{if(target===button)hide();};
            cell.replaceChildren(button);
        }
        return {attach,hide};
    }
    // Source: src/shared/layout.js
    // Scoped to the panel. Keep the game's native palette and button styling.
    function styleRecordsPanel(document,panel) {
        const style=document.createElement('style');
        style.textContent=`
#sg-combined-records { --sg-rule:1px solid #9a6f374d; color:#342310; line-height:1.35; }
#sg-combined-records [hidden] { display:none !important; }
#sg-combined-records [data-role="mast"] { container:sg-mast / inline-size; }
#sg-combined-records [data-role="header"] { display:flex; flex-wrap:wrap; align-items:center; gap:4px 12px; }
#sg-combined-records [data-role="header"] h2 { font-size:1.42em; line-height:1.2; color:#37230f; padding:0; }
#sg-combined-records [data-role="version"] { color:#745735; }
#sg-combined-records [data-role="page-points"] { padding-left:12px; border-left:var(--sg-rule); font-weight:bold; }
#sg-combined-records [data-role="page-points"] > span { font-weight:normal; }
#sg-combined-records [data-role="settings"] label { display:inline-flex; align-items:center; gap:4px; }
#sg-combined-records [data-role="status-line"],
#sg-combined-records [data-role="today-heading"] { display:flex; align-items:center; gap:3px 12px; flex-wrap:wrap; }
#sg-combined-records [data-role="status-line"] { margin-top:4px; font-size:93%; color:#543b20; }
#sg-combined-records [data-role="status-copy"] { flex:1 1 0; overflow-wrap:anywhere; min-width:0; }
#sg-combined-records [data-role="snapshot-comparison"]:not(:empty)::before { content:" · "; }
#sg-combined-records details { max-width:100%; min-width:0; }
#sg-combined-records details[open] { order:5; flex:1 0 100%; padding:4px 0; border-top:var(--sg-rule); }
#sg-combined-records summary { cursor:pointer; font-weight:bold; color:#633b17; }
#sg-combined-records summary:hover { text-decoration:underline; }
#sg-combined-records [data-role="personal-today"] { container:sg-today / inline-size; min-width:0; margin:6px 0; padding-top:5px; border-top:var(--sg-rule); }
#sg-combined-records [data-role="today-heading"] { margin-bottom:4px; }
#sg-combined-records [data-role="today-heading"] strong { font-size:1.08em; }
#sg-combined-records [data-role="today-status"] { margin-right:auto; font-size:92%; color:#634925; overflow-wrap:anywhere; }
#sg-combined-records [data-role="personal-today"] table { width:100%; table-layout:fixed; border-spacing:1px; margin:0; font-variant-numeric:tabular-nums; }
#sg-combined-records [data-role="personal-today"] :is(td,th) { text-align:center; padding:4px; overflow-wrap:anywhere; }
#sg-combined-records [data-role="personal-today"] :is(td,th):first-child { text-align:left; padding-left:8px; width:17%; }
#sg-combined-records [data-role="personal-today"] td { font-weight:bold; }
#sg-combined-records [data-role="personal-today"] td span { font-weight:normal; color:#664521; white-space:nowrap; }
#sg-combined-records [data-role="actions"] { min-width:0; }
#sg-combined-records [data-role="filters"] { container:sg-filters / inline-size; min-width:0; }
#sg-combined-records [data-role="filter-row"] { padding:5px 0; grid-template-columns:minmax(116px,.74fr) minmax(195px,1.3fr) minmax(166px,1fr) minmax(286px,1.42fr); }
#sg-combined-records [data-role="filter-row"] > * { min-width:0; }
#sg-combined-records [data-role="filter-row"] > label > span { min-width:3.2em; }
#sg-combined-records [data-role="tribe-stats"] { display:contents; }
#sg-combined-records [data-role="tribe-stats"] > span { display:flex; align-items:center; gap:7px; min-height:23px; }
#sg-combined-records [data-role="distance-filter"] { justify-content:flex-end; }
#sg-combined-records [data-action="self"] { min-width:10em; }
#sg-combined-records [data-role="page-jump"] > span { min-width:5.5ch; font-variant-numeric:tabular-nums; }
#sg-combined-records [data-role="search-results"] { position:absolute; right:6px; pointer-events:none; font-size:88%; color:#71512c; font-variant-numeric:tabular-nums; }
#sg-combined-records [data-role="distance-filter"] > label:nth-child(2) { flex:1; }
#sg-combined-records [data-field="distance"] { flex:1; min-width:4em; }
#sg-combined-records [data-role="continent-filter"] > label { flex:1 1 auto; }
#sg-combined-records [data-role="filter-row"] select { flex:1 1 0; width:0; min-width:72px; }
#sg-combined-records [data-role="filter-row"] label,
#sg-combined-records [data-role="search-form"] label,
#sg-combined-records [data-role="pagination"] label { display:inline-flex; align-items:center; gap:4px; min-width:0; white-space:nowrap; }
#sg-combined-records :is(select,input:not([type="checkbox"])) { box-sizing:border-box; height:23px; padding:1px 4px; font:inherit; border:1px solid #ad8b59; border-radius:2px; background:#fffaf0; color:inherit; }
#sg-combined-records input[type="checkbox"] { margin:0; accent-color:#805125; }
#sg-combined-records :is(input,select):disabled { opacity:.63; }
#sg-combined-records .btn { min-height:23px; box-sizing:border-box; white-space:nowrap; }
#sg-combined-records :focus-visible { outline:2px solid #7e4c15; outline-offset:1px; }
#sg-combined-records [data-role="tools"] { display:flex; flex-wrap:wrap; align-items:center; gap:5px 14px; min-width:0; }
#sg-combined-records [data-role="search-row"] { flex:1 1 310px; }
#sg-combined-records [data-role="search-form"] { flex:1 1 188px; min-width:0; }
#sg-combined-records [data-role="search-form"] label { flex:1 1 90px; position:relative; }
#sg-combined-records [data-field="search"] { flex:1; min-width:48px; }
#sg-combined-records [data-role="pagination"] { flex:0 1 auto; margin-left:auto; }
#sg-combined-records [data-role="pagination"] :is(form,label) { white-space:nowrap; }
#sg-combined-records [data-role="page-error"]:empty { display:none; }
#sg-combined-records [data-role="ranking-scroll"] { flex:1 0 100%; min-width:0; }
#sg-combined-records [data-role="ranking-table"] { border-spacing:1px; font-variant-numeric:tabular-nums; }
#sg-combined-records [data-role="ranking-table"] :is(th,td) { padding:3px 4px; vertical-align:middle; }
#sg-combined-records [data-role="ranking-table"] th { position:relative; height:2.4em; text-align:left; line-height:1.18; }
#sg-combined-records th button:is([data-sort],[data-filter]) { border:none; margin:0; border-radius:0; font:inherit; color:inherit; cursor:pointer; background:none; box-shadow:none; text-shadow:none; }
#sg-combined-records th button[data-sort] { display:block; width:100%; text-align:inherit; padding:0 12px 0 0; min-height:2.4em; white-space:normal; }
#sg-combined-records th button[data-filter] { display:grid; place-items:center; position:absolute; inset:0 0 0 auto; width:15px; padding:0; opacity:.53; }
#sg-combined-records th button[data-filter]::after { content:""; width:9px; height:9px; background:currentColor; clip-path:polygon(0 0,100% 0,63% 46%,63% 80%,37% 100%,37% 46%); }
#sg-combined-records th button[data-sort]:hover { color:#773004; text-decoration:underline; }
#sg-combined-records th button[data-filter]:is(:hover,:focus-visible,[aria-expanded="true"]),#sg-combined-records th[data-filtered] button[data-filter] { background:#79501e; opacity:1; color:#fff6d7; }
#sg-combined-records th[aria-sort] { box-shadow:inset 0 -2px #773004; }
#sg-combined-records th[aria-sort]::after { content:""; pointer-events:none; position:absolute; bottom:2px; left:calc(50% - 5px); border-inline:4px solid transparent; border-bottom:4px solid #773004; }
#sg-combined-records th[aria-sort="descending"]::after { border-top:4px solid #773004; border-bottom:0; }
#sg-combined-records [data-role="column-filter"] { position:fixed; z-index:100001; padding:10px; background:#fff0cd; color:#432b13; border:1px solid #92632f; border-radius:3px; box-shadow:0 3px 12px #35220840; box-sizing:border-box; width:min(278px,95vw); max-height:93vh; overflow:auto; }
#sg-combined-records [data-role="column-filter"] div { display:flex; align-items:center; gap:6px; margin-top:7px; }
#sg-combined-records [data-role="column-filter"] label { flex:1; min-width:0; }
#sg-combined-records [data-role="column-filter"] input { display:block; width:100%; margin-top:3px; }
#sg-combined-records [data-role="column-filter"] [role="alert"] { color:#9a2605; }
#sg-combined-records [data-role="column-filter"] button:last-child { margin-left:auto; }
#sg-combined-records [data-role="ranking-table"][data-distance] :is(th,td) { padding-inline:3px; }
#sg-combined-records [data-role="ranking-table"] :is(.sg-numeric,td:not(.sg-name)) { text-align:right; }
#sg-combined-records [data-role="ranking-table"] .sg-name { min-width:4em; max-width:7em; white-space:normal; overflow-wrap:anywhere; }
#sg-combined-records [data-role="ranking-table"] td:nth-child(3).sg-name { min-width:6em; max-width:10em; }
#sg-combined-records [data-role="ranking-table"] [data-record-date] { line-height:1.35; text-underline-offset:2px; }
@container sg-mast (max-width: 545px) {
    #sg-combined-records [data-role="header"] h2 { flex-basis:100%; }
    #sg-combined-records [data-role="page-points"] { border:0; padding:0; }
}
@container sg-mast (max-width: 805px) {
    #sg-combined-records [data-role="status-copy"] { flex-basis:100%; }
}
@container sg-filters (max-width: 805px) {
    #sg-combined-records [data-role="filter-row"] { grid-template-columns:repeat(2,minmax(0,1fr)); }
    #sg-combined-records [data-role="distance-filter"] { justify-content:flex-start; }
    #sg-combined-records [data-role="pagination"] { flex:1 1 100%; justify-content:space-between; }
}
@container sg-filters (max-width: 600px) {
    #sg-combined-records [data-role="filter-row"] { grid-template-columns:minmax(0,1fr); }
    #sg-combined-records [data-role="search-form"] label:focus-within [data-role="search-results"] { display:none; }
    #sg-combined-records [data-field="search"]:focus { padding-right:4px !important; }
    #sg-combined-records [data-role="tribe-stats"] > span > span { width:101px; }
    #sg-combined-records [data-role="filter-row"] > label,
    #sg-combined-records [data-role="continent-filter"] > label { display:grid; grid-template-columns:104px minmax(0,1fr); }
    #sg-combined-records [data-role="tribe-filter"] > label { width:104px; }
    #sg-combined-records [data-role="filter-row"] select { width:100%; }
    #sg-combined-records [data-role="distance-filter"] > label:first-child { width:104px; }
    #sg-combined-records [data-role="pagination"] { column-gap:3px; }
    #sg-combined-records [data-role="pagination"] .btn { padding-inline:4px; }
    #sg-combined-records [data-role="pagination"] label { gap:2px; }
}
@container sg-filters (max-width: 445px) {
    #sg-combined-records [data-role="pagination"] button span { display:none; }
    #sg-combined-records [data-role="pagination"] button { min-width:25px; }
    #sg-combined-records [data-action="previous"]::before { content:"‹"; font-size:15px; }
    #sg-combined-records [data-action="next"]::before { content:"›"; font-size:15px; }
}
@container sg-today (max-width: 575px) {
    #sg-combined-records [data-role="today-heading"] { justify-content:space-between; }
    #sg-combined-records [data-role="personal-today"] table { display:grid; grid-template-columns:45% 55%; grid-auto-flow:column; grid-template-rows:repeat(5,auto); }
    #sg-combined-records [data-role="personal-today"] :is(thead,tbody,tr) { display:contents; }
    #sg-combined-records [data-role="personal-today"] tr :is(td,th):nth-child(n) { width:auto; padding:3px 7px; text-align:left; }
    #sg-combined-records [data-role="personal-today"] th { grid-column:1; }
    #sg-combined-records [data-role="personal-today"] td { grid-column:2; }
}
`;
        panel.append(style);
    }
    // Source: src/shared/sort.js
    const rankingSortKeys=new Set(['rank','points','name','tribe','distance','total','loot','villages','scavenge','oda','odd','ods','odTotal','members']);
    const rankingNames=new Intl.Collator('en',{numeric:true,sensitivity:'accent'});
    function defaultSortDirection(key) {
        return ['rank','name','tribe','distance'].includes(key) ? 'asc' : 'desc';
    }
    function rankingValue(row,key) {
        if(row.pending?.[key]) return null;
        const value=key==='tribe'?row.tribe?.name:row[key];
        if(key==='name'||key==='tribe') return typeof value==='string'?value.trim()||null:null;
        if(key==='distance') return Number.isFinite(value) && value>=0 ? value : null;
        return Number.isSafeInteger(value) && value>=(key==='rank'?1:0) ? value : null;
    }
    function sortRankingRows(rows,key,direction=defaultSortDirection(key)) {
        if(!rankingSortKeys.has(key) || (direction!=='asc' && direction!=='desc')) return rows.slice();
        const text=key==='name' || key==='tribe';
        const sign=direction==='asc'?1:-1;
        // Normalize once per row. Stable sorting preserves the original order of ties in either direction.
        const items=rows.map(row=>({row,value:rankingValue(row,key)}));
        items.sort(({value:a},{value:b})=>{
            if(a===b) return 0;
            if(a===null) return 1;
            if(b===null) return -1;
            return sign*(text?rankingNames.compare(a,b):a-b);
        });
        return items.map(item=>item.row);
    }
    // Source: src/shared/columns.js
    // Each view has independent, local-only sorting and filters. Never rewrite snapshot ranks.
    function createRankingColumns(window,panel,add,redraw) {
        const document=window.document;
        const initial=()=>({key:'rank',direction:'asc',filters:new Map()});
        const views={players:initial(),tribes:initial()};
        let distanceMode=false,closeMenu=()=>{};
        function prepare(view,byDistance,includeVillages) {
            closeMenu();
            const state=views[view];
            if(view==='players'&&distanceMode!==byDistance){
                distanceMode=byDistance;
                state.key='rank';state.direction='asc';
                state.filters.delete('distance');state.filters.delete('rank');
            }
            if(!includeVillages){
                for(const other of Object.values(views)){
                    other.filters.delete('villages');
                    if(other.key==='villages'){other.key='rank';other.direction='asc';}
                }
            }
            return state;
        }
        function apply(rows,state) {
            for(const [key,filter] of state.filters){
                rows=rows.filter(row=>{
                    const value=rankingValue(row,key);
                    if(value===null)return false;
                    if(filter.text!==undefined)return value.toLowerCase().includes(filter.text.toLowerCase());
                    return value>=filter.min&&value<=filter.max;
                });
            }
            if(state.key==='rank'&&state.direction==='asc')return rows;
            return sortRankingRows(rows,state.key,state.direction);
        }
        function openFilter(anchor,state,key,title) {
            if(anchor.getAttribute('aria-expanded')==='true'){closeMenu();return;}
            closeMenu();
            const current=state.filters.get(key);
            const form=add('form',undefined,panel);
            form.dataset.role='column-filter';form.setAttribute('role','dialog');
            form.setAttribute('aria-label','Filter by '+title);form.autocomplete='off';
            add('strong','Filter by '+title,form);
            const fields=add('div',undefined,form);
            const field=(caption,name,value)=>{
                const input=add('input',undefined,add('label',caption,fields));
                input.name=name;input.dataset.bound=name;
                if(name==='text'){input.type='search';input.maxLength=256;}
                else {input.type='number';input.min='0';input.step=key==='distance'?'any':'1';input.max=String(Number.MAX_SAFE_INTEGER);}
                if(value!=null&&value!==Infinity)input.value=String(value);
                return input;
            };
            const text=key==='name'||key==='tribe';
            const first=text?field('Contains','text',current?.text):field('Minimum','min',current?.min);
            const last=text?null:field('Maximum','max',current?.max);
            const error=add('span',undefined,form);error.setAttribute('role','alert');
            const actions=add('div',undefined,form);
            const submit=add('button','Apply',actions);submit.type='submit';submit.dataset.action='apply-column';
            const clear=add('button','Clear filter',actions);clear.type='button';clear.dataset.action='clear-column';
            const cancel=add('button','Cancel',actions);cancel.type='button';
            const outside=event=>{if(!form.contains(event.target)&&!anchor.contains(event.target))closeMenu();};
            const escape=event=>{if(event.key==='Escape'){event.preventDefault();closeMenu();anchor.focus({preventScroll:true});}};
            const position=()=>{
                const r=anchor.getBoundingClientRect();
                const left=Math.max(6,Math.min(r.right-form.offsetWidth,window.innerWidth-form.offsetWidth-6));
                const top=r.bottom+form.offsetHeight+6<=window.innerHeight?r.bottom+3:r.top-form.offsetHeight-3;
                form.style.left=left+'px';form.style.top=Math.max(6,top)+'px';
            };
            closeMenu=()=>{
                form.remove();anchor.setAttribute('aria-expanded','false');
                document.removeEventListener('pointerdown',outside,true);
                document.removeEventListener('focusin',outside,true);
                document.removeEventListener('keydown',escape,true);
                window.removeEventListener('resize',position);
                window.removeEventListener('scroll',position,true);
                closeMenu=()=>{};
            };
            const commit=filter=>{
                if(filter)state.filters.set(key,filter);else state.filters.delete(key);
                closeMenu();redraw('filter',key);
            };
            cancel.onclick=()=>{closeMenu();anchor.focus({preventScroll:true});};
            clear.onclick=()=>commit(null);
            form.onsubmit=event=>{
                event.preventDefault();
                if(!form.checkValidity())return;
                if(text){const query=first.value.trim();commit(query?{text:query}:null);return;}
                if(!first.value&&!last.value){commit(null);return;}
                const min=first.value?first.valueAsNumber:0,max=last.value?last.valueAsNumber:Infinity;
                if(min>max){error.textContent='Minimum must not exceed maximum.';position();return;}
                commit({min,max});
            };
            anchor.setAttribute('aria-expanded','true');
            document.addEventListener('pointerdown',outside,true);
            document.addEventListener('focusin',outside,true);
            document.addEventListener('keydown',escape,true);
            window.addEventListener('resize',position);
            window.addEventListener('scroll',position,true);
            position();first.focus({preventScroll:true});first.select();
        }
        function header(tr,state,key,title,disabled,help) {
            const th=add('th',undefined,tr);th.scope='col';
            if(key!=='name'&&key!=='tribe')th.classList.add('sg-numeric');
            if(disabled){th.textContent=title;return;}
            const selected=key===state.key;
            if(selected)th.setAttribute('aria-sort',state.direction==='asc'?'ascending':'descending');
            const sort=add('button',title,th);sort.className='';sort.type='button';sort.dataset.sort=key;
            const direction=selected?(state.direction==='asc'?'desc':'asc'):defaultSortDirection(key);
            sort.setAttribute('aria-label','Sort '+title+' '+(direction==='asc'?'ascending':'descending'));
            if(help)sort.title=help;
            sort.onclick=()=>{state.key=key;state.direction=direction;redraw('sort',key);};
            const filter=add('button',undefined,th);filter.className='';filter.type='button';filter.dataset.filter=key;
            filter.setAttribute('aria-haspopup','dialog');filter.setAttribute('aria-expanded','false');
            const active=state.filters.get(key);
            const criteria=active?(active.text??(active.min+' – '+(active.max===Infinity?'∞':active.max))):'';
            filter.setAttribute('aria-label','Filter by '+title+(active?' · '+criteria:''));
            if(active)th.dataset.filtered='true';
            filter.onclick=()=>openFilter(filter,state,key,title);
        }
        return {prepare,apply,header,close:()=>closeMenu(),hasFilters:view=>views[view].filters.size>0,clear:view=>views[view].filters.clear()};
    }
    // Source: src/shared/world-refresh.js
    // Admission is shared by every Library world collection on this game origin.
    // A committed start survives failure, cancellation, reloads and other tabs.
    function createWorldRefreshGate(window, interval=EDITION.worldRefreshInterval, clock=()=>Date.now()) {
        const error=(message,code,nextAllowedAt)=>Object.assign(new Error(message),{code,nextAllowedAt});
        const unavailable=()=>error('World refresh storage is unavailable. Enable IndexedDB to collect world data; cached rankings and Refresh today remain available.','WORLD_REFRESH_STORAGE');
        const origin=new URL(window.location.href).origin;
        const transact=(claim,signal)=>new Promise((resolve,reject)=>{
            let request,db,settled=false;
            const timeout=setTimeout(()=>fail(unavailable()),3000);
            const fail=reason=>{if(settled)return;settled=true;clearTimeout(timeout);db?.close();reject(reason);};
            try{if(!window.indexedDB)throw unavailable();request=window.indexedDB.open('sg-combined-records:world-refresh:v1',1);}catch{fail(unavailable());return;}
            request.onupgradeneeded=()=>{request.result.createObjectStore('starts');};
            request.onerror=()=>fail(unavailable());request.onblocked=()=>fail(unavailable());
            request.onsuccess=()=>{
                db=request.result;if(settled){db.close();return;}
                let tx,result,denial;
                try{
                    tx=db.transaction('starts',claim?'readwrite':'readonly');
                    const store=tx.objectStore('starts'),read=store.get(origin);
                    read.onsuccess=()=>{
                        if(claim&&signal?.aborted){denial=error('World refresh cancelled.','ABORT_ERR');return;}
                        const now=clock(),saved=read.result;
                        // Corrupt persisted state must not silently admit a collection.
                        if(saved!==undefined&&(!Number.isSafeInteger(saved)||saved<0||!Number.isSafeInteger(saved+interval)||Number.isNaN(new Date(saved+interval).getTime()))){denial=unavailable();return;}
                        const nextAllowedAt=saved===undefined?0:saved+interval;
                        result={nextAllowedAt};
                        if(!claim)return;
                        if(now<nextAllowedAt){denial=error('World refresh available '+new Date(nextAllowedAt).toLocaleString()+'.','WORLD_REFRESH_COOLDOWN',nextAllowedAt);return;}
                        if(!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(now+interval)||Number.isNaN(new Date(now+interval).getTime())){denial=unavailable();return;}
                        store.put(now,origin);result={nextAllowedAt:now+interval};
                    };
                    tx.oncomplete=()=>{db.close();if(settled)return;settled=true;clearTimeout(timeout);denial?reject(denial):resolve(result);};
                    tx.onerror=tx.onabort=()=>fail(unavailable());
                }catch{fail(unavailable());}
            };
        });
        if(!interval)return {read:async()=>({nextAllowedAt:0}),claim:async()=>({nextAllowedAt:0})};
        return {read:()=>transact(false),claim:({signal}={})=>transact(true,signal)};
    }
    // Source: src/shared/panel.js
    function mount(window, cache, loader = loadRankings, todayLoader = loadPersonalToday, launchContext=null, continentServices={}) {
        const launchURL=new URL(window.location.href);
        if(launchURL.pathname.endsWith('/game.php') && (launchURL.searchParams.get('screen')!=='ranking' || launchURL.searchParams.get('mode')!=='in_a_day')) {
            // Full game navigation ends this execution; click the quickbar again after arrival.
            window.location.assign(gameURL(launchURL.href,{screen:'ranking',mode:'in_a_day',type:'scavenge'}));
            return;
        }
        const document = window.document;
        const tooltipValues=new WeakMap();
        const refreshPanelTooltips=()=>{if(typeof window.UI?.updateToolTip!=='function')return;for(const element of panel.querySelectorAll('[title]')){const text=element.title;if(tooltipValues.get(element)===text)continue;const escaped=text.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));try{window.UI.updateToolTip(element,escaped);tooltipValues.set(element,element.title);}catch{/* Native tooltip support must never prevent access to record details. */}}};
        const clearPanelTooltip=element=>{if(tooltipValues.has(element)&&typeof window.UI?.updateToolTip==='function'){try{window.UI.updateToolTip(element,'');}catch{/* Removing native help must not prevent rendering. */}tooltipValues.delete(element);}element.removeAttribute('title');};
        const existing = document.getElementById('sg-combined-records');
        if(existing&&!prepareExistingPanel(window,existing,launchContext))return;
        const panel=document.createElement('section');panel.id='sg-combined-records';panel.className='vis';
        panel.style.cssText='padding:8px 10px;margin:5px 0;min-width:0;width:100%;box-sizing:border-box;';
        styleRecordsPanel(document,panel);
        const add=(tag,text,parent=panel)=>{const el=document.createElement(tag);if(text !== undefined)el.textContent=text;if(tag==='p')el.style.margin='6px 0';if(tag==='td')el.className='lit-item';if(tag==='button')el.className='btn';parent.append(el);return el;};
        const mast=add('div');mast.dataset.role='mast';
        const header=add('div',undefined,mast);header.dataset.role='header';
        const heading=add('h2','Combined daily records',header);heading.style.cssText='display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0;';heading.append(document.createTextNode(' '));
        const version=add('small',`v${VERSION}`,heading);version.dataset.role='version';version.setAttribute('aria-label',`Script version ${VERSION}`);version.style.cssText='font-size:60%;font-weight:normal;white-space:nowrap;';
        const pagePoints=add('span',undefined,header);pagePoints.dataset.role='page-points';pagePoints.hidden=true;
        const buttons=add('div',undefined,header);buttons.dataset.role='header-actions';
        buttons.style.cssText='display:flex;align-items:center;gap:5px;flex-wrap:wrap;margin-left:auto;';
        const headingControls=addEditionHeading(add,buttons,launchContext);
        if(headingControls?.updateStatus){
            headingControls.updateStatus.style.fontSize='90%';
            header.insertBefore(headingControls.updateStatus,buttons);
        }
        const summary=add('div',undefined,mast);summary.dataset.role='status-line';
        const statusCopy=add('div',undefined,summary);statusCopy.dataset.role='status-copy';
        const status=add('span','Ready. Load rankings to calculate totals.',statusCopy);status.setAttribute('role','status');status.setAttribute('aria-live','polite');
        const worldStatus=add('span',undefined,statusCopy);worldStatus.dataset.role='world-refresh';worldStatus.style.cssText=`display:${EDITION.worldRefreshInterval?'block':'none'};font-size:90%;`;worldStatus.hidden=!EDITION.worldRefreshInterval;
        const snapshotInfo=add('span',undefined,statusCopy);snapshotInfo.dataset.role='snapshot';snapshotInfo.hidden=true;snapshotInfo.style.display='none';
        const comparison=add('span',undefined,statusCopy);comparison.dataset.role='snapshot-comparison';
        const recordInfo=add('details',undefined,summary);recordInfo.dataset.role='record-info';recordInfo.hidden=true;recordInfo.style.cssText='display:none;max-width:100%;';add('summary','Record information',recordInfo).style.cursor='pointer';const recordInfoText=add('p',undefined,recordInfo);recordInfoText.style.margin='4px 0';

        const dates=createRecordDates(window,panel);
        const cacheNotice=add('p');cacheNotice.dataset.role='cache-notice';cacheNotice.hidden=true;cacheNotice.style.display='none';
        const settings=add('details',undefined,summary);settings.dataset.role='settings';add('summary','Settings',settings).style.cursor='pointer';
        const settingsFields=add('div',undefined,settings);settingsFields.style.cssText='display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:6px;';
        const todaySection=add('div');todaySection.dataset.role='personal-today';
        const actions=add('div');actions.dataset.role='actions';
        const filters=add('div',undefined,actions);filters.dataset.role='filters';
        const filterRow=add('div',undefined,filters);filterRow.dataset.role='filter-row';filterRow.style.cssText='display:grid;align-items:center;gap:8px;min-width:0;';
        const tools=add('div',undefined,filters);tools.dataset.role='tools';
        const searchRow=add('div',undefined,tools);searchRow.dataset.role='search-row';searchRow.style.cssText='display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;';
        const load=add('button','Load rankings',buttons);load.dataset.action='load';load.type='button';
        const refresh=add('button','Refresh',buttons);refresh.dataset.action='refresh';refresh.type='button';refresh.hidden=true;refresh.style.display='none';
        const cancel=add('button','Cancel',buttons);cancel.dataset.action='cancel';cancel.type='button';cancel.disabled=true;cancel.hidden=true;cancel.style.display='none';
        const close=add('button','Close',buttons);close.dataset.action='close';close.type='button';
        const viewLabel=add('label',undefined,filterRow);
        add('span','View',viewLabel);
        const view=add('select',undefined,viewLabel);view.dataset.field='view';view.name='sg-record-view';view.disabled=true;
        for(const [value,title] of [['players','Players'],['tribes','Tribes']]){const option=add('option',title,view);option.value=value;}
        const tribeStats=add('div',undefined,filterRow);tribeStats.dataset.role='tribe-stats';tribeStats.hidden=true;
        const tribeCounts=['Tribes','Players listed','Unaffiliated'].map(label=>{
            const item=add('span',undefined,tribeStats);
            add('span',label,item);return add('strong',undefined,item);
        });
        const tribeNote=add('p',undefined,recordInfo);tribeNote.dataset.role='tribe-note';
        const odNote=add('p',undefined,recordInfo);odNote.dataset.role='od-note';
        const tribeFilter=add('div',undefined,filterRow);tribeFilter.dataset.role='tribe-filter';tribeFilter.style.cssText='display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap;max-width:100%;min-width:0;';
        const tribeLabel=add('label',undefined,tribeFilter),only=add('input',undefined,tribeLabel);only.type='checkbox';only.name='sg-tribe-members';only.dataset.field='tribe-only';tribeLabel.append(document.createTextNode('Members only'));
        const tribeSelect=add('select',undefined,tribeFilter);tribeSelect.dataset.field='tribe';tribeSelect.name='sg-filter-tribe';tribeSelect.setAttribute('aria-label','Filter tribe');tribeSelect.style.cssText='max-width:100%;min-width:0;';
        const continentFilter=add('div',undefined,filterRow);continentFilter.dataset.role='continent-filter';continentFilter.style.cssText='display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap;max-width:100%;min-width:0;';
        const continentLabel=add('label','Continent ',continentFilter),continentSelect=add('select',undefined,continentLabel);continentSelect.dataset.field='continent';continentSelect.name='sg-filter-continent';continentSelect.setAttribute('aria-label','Continent');
        const distanceFilter=add('div',undefined,filterRow);
        distanceFilter.dataset.role='distance-filter';distanceFilter.style.cssText='display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap;max-width:100%;';
        const distanceLabel=add('label',undefined,distanceFilter),distanceEnabled=add('input',undefined,distanceLabel);
        distanceEnabled.type='checkbox';distanceEnabled.name='sg-distance-enabled';distanceEnabled.dataset.field='distance-enabled';
        distanceLabel.append(document.createTextNode('Within distance'));
        const radiusLabel=add('label',undefined,distanceFilter),radius=add('input',undefined,radiusLabel);
        radius.type='number';radius.name='sg-distance';radius.dataset.field='distance';radius.min='0';radius.max='1413';radius.step='any';radius.value='10';
        radius.setAttribute('aria-label','Maximum distance in fields');radius.style.width='5.5em';
        const originText=add('span',undefined,radiusLabel);
        const continentRefresh=add('button','Load continents',continentFilter);continentRefresh.type='button';continentRefresh.dataset.action='refresh-continents';
        const continentStatus=add('span','Not loaded.',continentFilter);continentStatus.dataset.role='continent-status';continentStatus.setAttribute('aria-live','polite');continentStatus.style.fontSize='90%';
        const continentInfo=add('details',undefined,summary);continentInfo.dataset.role='continent-info';continentInfo.style.cssText='max-width:100%;overflow-wrap:anywhere;';add('summary','Map data',continentInfo).style.cursor='pointer';add('p','Current public village export presence: a player matches when they own at least one village on the selected continent at download time. Records remain player-wide; this does not measure resources earned there or historical ownership.',continentInfo);
        const distanceHelp=add('p',undefined,continentInfo);distanceHelp.id='sg-distance-help';
        distanceEnabled.setAttribute('aria-describedby',distanceHelp.id);
        const distanceHint=add('span',undefined,distanceFilter);distanceHint.style.fontSize='90%';
        const continentTimestamp=add('span',undefined,continentInfo);continentTimestamp.dataset.role='continent-timestamp';continentTimestamp.style.cssText='display:block;font-size:90%;margin:4px 0;';
        const villageLabel=add('label',undefined,settingsFields),includeVillages=add('input',undefined,villageLabel);includeVillages.type='checkbox';includeVillages.name='sg-include-villages';includeVillages.dataset.field='include-villages';includeVillages.checked=true;villageLabel.append(document.createTextNode('Villages'));
        const intervalLabel=add('label','Interval ',settingsFields),requestInterval=add('select',undefined,intervalLabel);requestInterval.name='sg-request-interval';requestInterval.dataset.field='request-interval';
        for(const value of EDITION.delayOptions){const option=add('option',`${value} ms`,requestInterval);option.value=String(value);}
        const maximumLabel=add('label','Max requests ',settingsFields),maximumRequests=add('select',undefined,maximumLabel);maximumRequests.name='sg-maximum-requests';maximumRequests.dataset.field='maximum-requests';
        for(const value of EDITION.concurrencyOptions){const option=add('option',String(value),maximumRequests);option.value=String(value);}
        const output=add('div',undefined,tools);output.style.display='contents';
        view.setAttribute('aria-label','Ranking view');only.setAttribute('aria-label','Show only members of the selected tribe');includeVillages.setAttribute('aria-label','Load village counts');requestInterval.setAttribute('aria-label','Request interval in milliseconds');maximumRequests.setAttribute('aria-label','Maximum concurrent requests');
        requestInterval.style.width='6em';maximumRequests.style.width='5em';
        let controller=null,todayController=null,ticker=null,epoch=0,todayEpoch=0,model=null,lastComplete=null,refreshing=false,page=0,pageSize=25,viewName='players',tribeOnly=false,lastFetchStartedAt=null,requestDelay=EDITION.defaultDelay,requestMaximum=EDITION.defaultConcurrency;
        let continentController=null,continentIndex=null,continentVersion=0,continentPhase='idle',continentError='',selectedContinent='';
        const worldGate=createWorldRefreshGate(window);
        let worldNextAllowedAt=0,worldGatePending=Boolean(EDITION.worldRefreshInterval),worldGateError='',worldTimer=null;
        let continentCache=continentServices.cache;
        try{if(continentCache===undefined)continentCache=createContinentCache(window);}catch(error){continentCache={read:async()=>{throw error;},write:async()=>{throw error;}};}
        const continentLoader=continentServices.loader||loadContinents;
        let renderedContinentIndex,renderedOrigin,distances=null;
        const coordinate=value=>/^([0-9]{1,3})$/.test(String(value))?Number(value):NaN;
        const validRadius=()=>Number.isFinite(radius.valueAsNumber)&&radius.validity.valid;
        const updateContinents=()=>{
            const village=window.game_data?.village,x=coordinate(village?.x),y=coordinate(village?.y);
            const origin=Number.isInteger(x)&&Number.isInteger(y)?x+'|'+y:'';
            const distanceAvailable=Boolean(origin&&continentIndex?.positions);
            if(renderedContinentIndex!==continentIndex||origin!==renderedOrigin){
                renderedOrigin=origin;distances=null;
                continentSelect.replaceChildren();const all=add('option','All continents',continentSelect);all.value='';
                distanceEnabled.disabled=!distanceAvailable;
                if(!distanceAvailable)distanceEnabled.checked=false;
                distanceHint.hidden=distanceAvailable;
                distanceHint.textContent=distanceAvailable?'':!origin?'· No location':'· Refresh map';
                if(!distanceAvailable)distanceEnabled.title=!origin?'Distance needs active village coordinates.':'Refresh the map to enable distance.';
                else if(distanceEnabled.hasAttribute('title'))clearPanelTooltip(distanceEnabled);
                distanceHelp.textContent=!origin?'Distance needs active village coordinates.':!continentIndex?.positions?
                    'Distance needs a fresh village map. Load or refresh continents when available.':
                    'Distance is measured in fields from '+origin+' to each listed player’s nearest village. Equal distances share a rank. Resource percentages still use world leaders.';
                const ownContinents=new Set(viewer?.id!=null?continentIndex?.players?.[String(viewer.id)]||[]:[]);
                for(const value of continentIndex?.continents||[]){const own=ownContinents.has(value),option=add('option','K'+value+(own?' (you)':''),continentSelect);option.value=value;if(own)option.style.fontWeight='bold';}
                if(selectedContinent&&!continentIndex?.continents.includes(selectedContinent)){
                    selectedContinent='';continentError='Selected continent is no longer populated. Showing all continents.';
                }
                renderedContinentIndex=continentIndex;
            }
            distanceFilter.hidden=viewName==='tribes';
            distanceFilter.style.display=distanceFilter.hidden?'none':'inline-flex';
            const distanceActive=distanceEnabled.checked&&!distanceFilter.hidden;
            radius.disabled=!distanceActive;
            radius.setAttribute('aria-invalid',String(distanceActive&&!validRadius()));
            originText.textContent=distanceActive?' fields from '+origin:' fields';
            if(distanceActive&&!distances)distances=nearestVillageDistances(continentIndex,x,y);
            continentSelect.value=selectedContinent;continentSelect.disabled=!continentIndex;
            continentRefresh.textContent=continentIndex?'Refresh continents':'Load continents';
            if(continentRefresh.parentElement!==(continentIndex?continentInfo:continentFilter))(continentIndex?continentInfo:continentFilter).append(continentRefresh);
            continentTimestamp.textContent=continentIndex?`Loaded ${new Date(continentIndex.loadedAt).toLocaleString()}`:'';continentTimestamp.hidden=!continentTimestamp.textContent;continentTimestamp.style.display=continentTimestamp.hidden?'none':'block';
            continentStatus.textContent=continentPhase==='loading'?'Loading continents…':continentIndex?continentError:continentError||'Not loaded.';continentStatus.hidden=!continentStatus.textContent;continentStatus.style.display=continentStatus.hidden?'none':'';
            continentFilter.hidden=viewName==='tribes';continentFilter.style.display=continentFilter.hidden?'none':'inline-flex';
        };
        requestInterval.onchange=()=>{const value=Number(requestInterval.value);if(!controller&&!todayController&&!continentController&&!editionControls.busy&&EDITION.delayOptions.includes(value)){requestDelay=value;saveSettings();}requestInterval.value=String(requestDelay);};
        maximumRequests.onchange=()=>{const value=Number(maximumRequests.value);if(!controller&&!todayController&&!continentController&&!editionControls.busy&&EDITION.concurrencyOptions.includes(value)){requestMaximum=value;saveSettings();}maximumRequests.value=String(requestMaximum);};
        const queries={players:'',tribes:''},drafts={players:'',tribes:''};
        const viewer=window.game_data?.player,currentURL=window.location.href;
        const settingsURL=new URL(currentURL),settingsWorld=/^[a-z0-9_-]{1,40}$/i.test(window.game_data?.world||'')?window.game_data.world:settingsURL.hostname;
        const settingsKey=`${EDITION.settingsNamespace}:${settingsURL.origin}:${settingsWorld}`;
        let savedSettings=null;
        try{
            const value=JSON.parse(window.localStorage.getItem(settingsKey));
            if(value?.version===1&&[25,50,100,250].includes(value.pageSize)&&['players','tribes'].includes(value.view)&&typeof value.tribeOnly==='boolean'&&typeof value.selectedTribe==='string'&&/^(?:[1-9]\d{0,19})?$/.test(value.selectedTribe)&&typeof value.includeVillages==='boolean'&&EDITION.delayOptions.includes(value.requestDelay)&&EDITION.concurrencyOptions.includes(value.requestMaximum))savedSettings=value;
        }catch{/* Preferences must never prevent loading or restoring rankings. */}
        if(savedSettings){pageSize=savedSettings.pageSize;viewName=savedSettings.view;tribeOnly=savedSettings.tribeOnly;includeVillages.checked=savedSettings.includeVillages;requestDelay=savedSettings.requestDelay;requestMaximum=savedSettings.requestMaximum;}
        requestInterval.value=String(requestDelay);maximumRequests.value=String(requestMaximum);
        const nativeTodayContext=Boolean(document.querySelector('#in_a_day_ranking_table'));
        const todayHeading=add('div',undefined,todaySection);todayHeading.dataset.role='today-heading';
        add('strong','Your resources today',todayHeading);
        const todayRefresh=add('button','Refresh today',todayHeading);todayRefresh.type='button';todayRefresh.dataset.action='refresh-today';
        const todayStatus=add('span','Not loaded.',todayHeading);todayStatus.dataset.role='today-status';todayStatus.setAttribute('aria-live','polite');
        const comparisonInfo=add('details',undefined,todayHeading);comparisonInfo.dataset.role='today-comparison-info';comparisonInfo.hidden=true;comparisonInfo.style.cssText='display:none;max-width:100%;';
        add('summary','Comparison info',comparisonInfo).style.cursor='pointer';const comparisonText=add('p',undefined,comparisonInfo);comparisonText.style.margin='4px 0';
        todayHeading.append(todayRefresh);
        let todayEnabled=nativeTodayContext,todayData=null,todayPhase='idle',todayReason='',todayCells=null;
        const updateToday=()=>{
            if(todayEnabled&&!todayCells){
                const todayScroll=add('div',undefined,todaySection);todayScroll.style.cssText='overflow-x:auto;max-width:100%;';
                const table=add('table',undefined,todayScroll);table.className='vis';table.style.width='100%';
                const head=add('tr',undefined,add('thead',undefined,table));for(const title of ['Player','Total','Plundered','Villages plundered','Scavenged'])add('th',title,head);
                const tr=add('tr',undefined,add('tbody',undefined,table));tr.className='lit';
                const player=add('td',undefined,tr),name=viewer?.name||'You';
                if(viewer?.id!=null&&/^[1-9]\d*$/.test(String(viewer.id))){const link=add('a',name,player);link.href=gameURL(currentURL,{screen:'info_player',id:String(viewer.id)});}else player.textContent=name;
                todayCells=['total','loot','villages','scavenge'].map(key=>({key,element:add('td','—',tr)}));
            }
            const ownRecord=model?.complete&&viewer?.id!=null?model.datasets.players.find(row=>row.id===String(viewer.id)):null;
            const labels={total:'combined resource total (sum of your personal resource records)',loot:'plundered resource record',villages:'villages plundered record',scavenge:'scavenged resource record'};
            const captions={total:'Total',loot:'Plundered',villages:'Villages plundered',scavenge:'Scavenged'},comparisons=[];
            for(const cell of todayCells||[]){
                if(todayPhase!=='ready'){cell.element.textContent=todayPhase==='loading'?'…':'—';continue;}
                let reason='';
                if(!model?.complete)reason='Load a complete ranking to compare with your own best-ever records.';
                else if(!ownRecord)reason='Your player has no listed record in this complete ranking; a comparison is unavailable.';
                else if(cell.key==='villages'&&!model.includeVillages)reason='Village records were not loaded in this snapshot; a comparison is unavailable.';
                else if(!Number.isSafeInteger(ownRecord[cell.key])||ownRecord[cell.key]<=0)reason=`Your listed best-ever ${labels[cell.key]} is zero or unavailable; a percentage is undefined.`;
                const percent=reason?'—':percentageFormat.format(todayData[cell.key]/ownRecord[cell.key]*100)+'%';
                cell.element.textContent=todayData[cell.key].toLocaleString();
                add('span',` (${percent})`,cell.element);
                comparisons.push(reason||`${captions[cell.key]} best: ${ownRecord[cell.key].toLocaleString()}.`);
            }
            comparisonInfo.hidden=todayPhase!=='ready';comparisonInfo.style.display=comparisonInfo.hidden?'none':'';
            comparisonText.textContent=todayPhase==='ready'?`% of your own best records${model?.complete?' (snapshot '+model.loadedTimeText+')':''}. Total = best scavenged + best plundered; percentages may exceed 100%. ${[...new Set(comparisons)].join(' ')}`:'';
            todayStatus.textContent=todayPhase==='ready'?`Server ${todayData.date} ${todayData.time}`:todayPhase==='loading'?'Updating…':todayPhase==='idle'?'Not loaded.':'Unavailable'+(todayReason?': '+todayReason.replace(/^Today values unavailable:\s*/i,''):'');
            refreshPanelTooltips();
        };
        const setToday=(phase,data=null,reason='')=>{todayPhase=phase;todayData=data;todayReason=reason;updateToday();};
        const sharedFetch=(url,options)=>{lastFetchStartedAt=window.performance.now();return window.fetch(url,{cache:'no-store',...options});};
        const waitForPanelPace=async (signal,delay)=>{
            while(lastFetchStartedAt!==null&&delay-(window.performance.now()-lastFetchStartedAt)>0){
                const remaining=delay-(window.performance.now()-lastFetchStartedAt);
                await new Promise((resolve,reject)=>{
                    aborted(signal);
                    const finish=()=>{signal.removeEventListener('abort',cancel);resolve();};
                    const timer=window.setTimeout(finish,remaining);
                    const cancel=()=>{window.clearTimeout(timer);signal.removeEventListener('abort',cancel);reject(new Error('Loading cancelled.'));};
                    signal.addEventListener('abort',cancel,{once:true});
                });
                aborted(signal);
            }
        };
        const ownTribe=viewer?.ally!=null && /^[1-9]\d*$/.test(String(viewer.ally))?String(viewer.ally):null;
        let selectedTribe=savedSettings?savedSettings.selectedTribe:ownTribe||'';
        const saveSettings=()=>{
            try{window.localStorage.setItem(settingsKey,JSON.stringify({version:1,pageSize,view:viewName,tribeOnly,selectedTribe,includeVillages:includeVillages.checked,requestDelay,requestMaximum}));}
            catch{/* Storage may be disabled or full; in-memory controls still work. */}
        };
        let tribeOptionsState=null;
        const updateTribeFilter=()=>{
            const dataset=model?.datasets.tribes,complete=Boolean(model?.complete);
            const selectedMissing=selectedTribe&&selectedTribe!==ownTribe&&!dataset?.some(row=>row.id===selectedTribe)?selectedTribe:'';
            if(!tribeOptionsState||tribeOptionsState.dataset!==dataset||tribeOptionsState.complete!==complete||tribeOptionsState.selectedMissing!==selectedMissing){
                // Rebuild only for new ranking data or a changed missing-selection placeholder.
                // The aggregate dataset already follows combined totals, including competition-rank ties.
                const tribes=new Map((dataset||[]).map(row=>[row.id,row]));
                if(ownTribe&&!tribes.has(ownTribe))tribes.set(ownTribe,{id:ownTribe,name:'Your tribe'});
                if(selectedMissing)tribes.set(selectedMissing,{id:selectedMissing,name:'Selected tribe'});
                const ordered=[...tribes.values()];
                if(ownTribe&&tribes.has(ownTribe)){const index=ordered.findIndex(row=>row.id===ownTribe);ordered.unshift(...ordered.splice(index,1));}
                tribeSelect.replaceChildren();const blank=add('option','Select tribe',tribeSelect);blank.value='';
                for(const row of ordered){const title=complete&&row.rank?`${row.rank}. ${row.name}`:row.name;const option=add('option',title,tribeSelect);option.value=row.id;}
                tribeOptionsState={dataset,complete,selectedMissing};
            }
            tribeSelect.value=selectedTribe;only.checked=tribeOnly;only.disabled=!selectedTribe;
            only.title=only.disabled?'Select a tribe to filter its members.':'';
            tribeFilter.hidden=viewName==='tribes';tribeFilter.style.display=tribeFilter.hidden?'none':'inline-flex';
        };
        try {if(cache === undefined)cache=createRankingCache(window);}
        catch(error){cache={read:async()=>{throw error;},write:async()=>{throw error;}};}
        const notice=message=>{if(panel.isConnected){cacheNotice.textContent=message;cacheNotice.hidden=!message;cacheNotice.style.display=message?'':'none';}};
        const clearTicker=()=>{if(ticker !== null){window.clearInterval(ticker);ticker=null;}};
        const editionControls=createEditionControls({window,document,panel,headingControls,isBusy:()=>controller!==null||todayController!==null||continentController!==null,onActions:()=>updateActions(),launchContext});
        const updateActions=()=>{const busy=controller!==null||todayController!==null||continentController!==null||editionControls.busy;const worldBlocked=Boolean(EDITION.worldRefreshInterval&&(worldGatePending||worldGateError||Date.now()<worldNextAllowedAt));load.hidden=Boolean(lastComplete);refresh.hidden=!lastComplete;load.style.display=load.hidden?'none':'';refresh.style.display=refresh.hidden?'none':'';load.disabled=refresh.disabled=busy||worldBlocked;todayRefresh.disabled=busy;continentRefresh.disabled=busy||worldBlocked||Boolean(EDITION.worldRefreshInterval&&!lastComplete);continentRefresh.title=EDITION.worldRefreshInterval?lastComplete?'Collecting map data uses the same hourly world refresh allowance.':'Load rankings first; their collection includes map data.':'';editionControls.setDisabled(busy);cancel.disabled=!busy;cancel.hidden=!busy;cancel.style.display=busy?'':'none';includeVillages.disabled=requestInterval.disabled=maximumRequests.disabled=busy;
            if(EDITION.worldRefreshInterval)worldStatus.textContent=worldGatePending?'Checking world refresh availability…':worldGateError|| (Date.now()<worldNextAllowedAt?`World refresh available ${new Date(worldNextAllowedAt).toLocaleString()}. Rankings and map data share one hourly allowance.`:'World refresh available now. Rankings and map data share one hourly allowance.');
        };
        const scheduleWorldAvailability=()=>{if(worldTimer!==null)window.clearTimeout(worldTimer);worldTimer=null;if(panel.isConnected&&worldNextAllowedAt>Date.now())worldTimer=window.setTimeout(()=>{worldTimer=null;if(panel.isConnected)updateActions();},Math.min(2147483647,worldNextAllowedAt-Date.now()+1));};
        const claimWorldRefresh=async signal=>{
            aborted(signal);
            try{const state=await worldGate.claim({signal});worldNextAllowedAt=state.nextAllowedAt;worldGateError='';}
            catch(error){if(error.code==='WORLD_REFRESH_COOLDOWN')worldNextAllowedAt=error.nextAllowedAt;else if(error.code==='WORLD_REFRESH_STORAGE')worldGateError=error.message;throw error;}
            finally{scheduleWorldAvailability();if(panel.isConnected)updateActions();}
            aborted(signal);
        };
        const updateSnapshotInfo=()=>{
            recordInfo.hidden=!model;recordInfo.style.display=model?'inline-block':'none';recordInfoText.textContent=model?(model.complete?`${model.saved?'Saved in this browser.':'Not saved in this browser.'} Best-ever scavenged + plundered records; dates may differ. Only players with listed resource records count. Relative dates use the snapshot load time shown above. Records may change during loading. Village records may be from different dates than resource records. Hover over, focus or tap an underlined record for its date. Select a header to sort or use its funnel to filter. Clear resets search and column filters. Resource percentages always use the full ranking. Points and opponents defeated (ODA attacking, ODD defending, ODS supporting and OD total) come from public exports, which may lag the game. A dash means unavailable. Changes need two recorded values. These scores do not affect resource rank.`:'Incomplete preview: missing records are pending, world ranks are not final, and no complete snapshot has been saved.'):'';
            snapshotInfo.hidden=!model;snapshotInfo.style.display=model?'':'none';
            if(!model)return;
            odNote.hidden=!model.odHint;
            odNote.textContent=model.odHint||'';
            const mode=model.includeVillages?'Villages on':'Villages off';
            const nextMode=model.includeVillages!==includeVillages.checked?` Next refresh: village counts ${includeVillages.checked?'included':'not loaded'}.`:'';
            if(!model.complete){snapshotInfo.textContent=' '+mode+nextMode+' '+(model.stopped?'Incomplete preview — loading stopped. No complete snapshot was saved. World ranks and leader percentages are unavailable.':'Incomplete preview — loading continues in this page. Missing values are pending; world ranks and leader percentages appear only after completion.');return;}
            const when=model.loadedTimeText;
            snapshotInfo.textContent=` · ${refreshing?'Refreshing · ':''}Loaded ${when} · ${mode}${model.saved?'':' · Not saved'}${nextMode}`;
            refreshPanelTooltips();
        };
        const prepare=(rows,meta)=>{
            const datasets={players:rows,tribes:aggregateTribes(rows)},maxima={};
            for(const name of ['players','tribes'])maxima[name]=datasets[name].reduce((max,row)=>({scavenge:Math.max(max.scavenge,row.scavenge),loot:Math.max(max.loot,row.loot),total:Math.max(max.total,row.total)}),{scavenge:0,loot:0,total:0});
            const previous=meta.complete&&Array.isArray(meta.previous?.rows)&&Number.isSafeInteger(meta.previous.loadedAt)&&meta.previous.loadedAt>0&&!Number.isNaN(new Date(meta.previous.loadedAt).getTime())&&(meta.previous.includeVillages!==false)===(meta.includeVillages!==false)?meta.previous:null;
            const odKeys=Object.keys(DEFEATED_PATHS);
            const hasOD=list=>list.some(row=>odKeys.some(key=>validSnapshotScore(row[key])));
            let odHint='';
            if(meta.complete&&rows.length){
                if(!hasOD(rows))odHint='No opponents defeated scores in this snapshot. Use the main Refresh to collect available scores. Changes need two recorded values.';
                else if(!previous||!hasOD(previous.rows))odHint='OD changes appear after two complete snapshots contain scores for the same player and category.';
            }
            return {includeVillages:true,...meta,previous,odHint,changes:previous?compareSnapshots(rows,previous.rows):null,rows,datasets,maxima,loadedTimeText:meta.complete?new Date(meta.loadedAt).toLocaleString():'',unaffiliated:rows.length-datasets.tribes.reduce((sum,row)=>sum+row.members,0)};
        };
        const percentageFormat=new Intl.NumberFormat(undefined,{maximumFractionDigits:2});
        const withPercentage=(value,maximum)=>{
            const percent=maximum===0?'—':value===maximum?'100%':`${percentageFormat.format(Math.min(99.99,value/maximum*100))}%`;
            return `${value.toLocaleString()} (${percent})`;
        };
        const searchForm=add('form',undefined,searchRow);searchForm.dataset.role='search-form';searchForm.autocomplete='off';searchForm.style.cssText='display:flex;align-items:center;gap:4px;flex-wrap:wrap;max-width:100%;';
        const searchLabel=add('label','Search',searchForm),search=add('input',undefined,searchLabel);search.type='text';search.name='sg-record-search';search.autocomplete='off';search.dataset.field='search';search.style.cssText='width:12em;max-width:100%;box-sizing:border-box;';
        const searchCount=add('span',undefined,searchLabel);searchCount.dataset.role='search-results';searchCount.hidden=true;
        const columns=createRankingColumns(window,panel,add,(action,key)=>{
            const left=output.querySelector('[data-role="ranking-scroll"]')?.scrollLeft||0;
            page=0;render();
            const scroll=output.querySelector('[data-role="ranking-scroll"]');
            if(scroll)scroll.scrollLeft=left;
            output.querySelector(`button[data-${action}="${key}"]`)?.focus({preventScroll:true});
        });
        const searchGo=add('button','Go',searchForm);searchGo.type='submit';searchGo.dataset.action='search';
        const clearSearch=add('button','Clear',searchForm);clearSearch.type='button';clearSearch.dataset.action='clear-search';
        const self=add('button','Go to yourself',searchRow);self.type='button';self.dataset.action='self';
        search.oninput=()=>{drafts[viewName]=search.value;clearSearch.disabled=!search.value&&!queries[viewName]&&!columns.hasFilters(viewName);};
        searchForm.onsubmit=event=>{event.preventDefault();drafts[viewName]=search.value;queries[viewName]=search.value.trim();page=0;render();};
        clearSearch.onclick=()=>{columns.clear(viewName);queries[viewName]=drafts[viewName]='';page=0;render();};
        const render=()=>{
            const previousSearch=search;
            const restoreSearchFocus=previousSearch===document.activeElement;
            const caret=restoreSearchFocus?[previousSearch.selectionStart,previousSearch.selectionEnd]:null;
            columns.close();dates.hide();output.replaceChildren();comparison.textContent='';updateTribeFilter();updateContinents();
            searchRow.hidden=!model;searchRow.style.display=model?'flex':'none';
            tribeStats.hidden=!model||viewName!=='tribes';
            tribeNote.hidden=tribeStats.hidden;
            if(!model){view.disabled=true;refreshPanelTooltips();return null;}
            const isTribe=viewName==='tribes',allEntries=model.datasets[viewName],max=model.maxima[viewName],preview=!model.complete;
            const query=queries[viewName].toLowerCase();
            const byDistance=!isTribe&&distanceEnabled.checked;
            const columnState=columns.prepare(viewName,byDistance,model.includeVillages);
            const maxDistance=validRadius()?radius.valueAsNumber:-1;
            // Apply both filters to the player. The nearest village may be across a continent boundary.
            const inArea=row=>isTribe||(
                (!selectedContinent||continentIndex?.players[row.id]?.includes(selectedContinent))&&
                (!byDistance||distances.get(row.id)<=maxDistance)
            );
            let entries=allEntries.filter(row=>inArea(row)&&(isTribe||!tribeOnly||!selectedTribe||row.tribe?.id===selectedTribe)&&(!query||row.name.toLowerCase().includes(query)||(!isTribe&&row.tribe?.name.toLowerCase().includes(query))));
            if(byDistance){
                // Local order and ranks never mutate the world snapshot or its comparison.
                entries=entries.map(row=>({...row,distance:distances.get(row.id)}))
                    .sort((a,b)=>a.distance-b.distance||numericIDs.compare(a.id,b.id));
                entries.forEach((row,i)=>{row.rank=i&&row.distance===entries[i-1].distance?entries[i-1].rank:i+1;});
            }
            if(!preview)entries=columns.apply(entries,columnState);
            const viewerId=isTribe?viewer?.ally:viewer?.id;
            const identified=viewerId!=null&&String(viewerId)!=='0';
            const viewerIndex=identified?entries.findIndex(row=>row.id===String(viewerId)):-1;
            const viewerHidden=identified&&viewerIndex<0&&allEntries.some(row=>row.id===String(viewerId));
            const pages=Math.max(1,Math.ceil(entries.length/pageSize));page=Math.min(page,pages-1);
            view.disabled=false;view.value=viewName;
            if(isTribe){
                tribeCounts[0].textContent=allEntries.length.toLocaleString();
                tribeCounts[1].textContent=(model.rows.length-model.unaffiliated).toLocaleString();
                tribeCounts[2].textContent=model.unaffiliated.toLocaleString();
                tribeNote.textContent=`Totals sum listed contributors' records. Dates may differ. Changes include membership changes. ${model.unaffiliated} unaffiliated player${model.unaffiliated===1?'':'s'} excluded.${preview?' Tribe sums and player counts are provisional.':''}`;
            }
            const filtered=Boolean(query||byDistance||columns.hasFilters(viewName)||(!isTribe&&(selectedContinent||tribeOnly&&selectedTribe)));
            searchCount.hidden=!filtered;
            search.style.paddingRight=filtered?'6.5em':'';
            searchCount.textContent=filtered?`${entries.length}/${allEntries.length}`:'';
            searchCount.setAttribute('aria-label',`${entries.length} of ${allEntries.length} ${isTribe?'tribes':'players'} shown`);
            clearSearch.setAttribute('aria-label',columns.hasFilters(viewName)?'Clear search and column filters':'Clear search');
            comparison.textContent=preview?'Changes: — · Incomplete preview':model.previous?`Changes since ${new Date(model.previous.loadedAt).toLocaleString()}${model.previous.saved===false?' (previous snapshot not saved in this browser)':''}.`:'Changes: — · No matching previous snapshot';
            const controls=add('div',undefined,output);controls.dataset.role='pagination';controls.style.cssText='display:flex;align-items:center;gap:5px;flex-wrap:wrap;';
            const tableScroll=add('div',undefined,output);tableScroll.dataset.role='ranking-scroll';tableScroll.style.cssText='overflow-x:auto;max-width:100%;';
            if(byDistance&&maxDistance<0)add('p','Enter a distance from 0 to 1413 fields.',output);
            else if(!entries.length)add('p',`No matching ${isTribe?'tribes':'players'}. Clear the search or adjust the filters.`,output);
            const table=add('table',undefined,tableScroll);table.dataset.role='ranking-table';table.className='vis';if(byDistance)table.dataset.distance='true';table.style.width='100%';
            const head=add('thead',undefined,table),hr=add('tr',undefined,head);
            const headers=isTribe?[['rank','Rank'],['name','Tribe']]:[['rank','Rank'],['points','Points'],['name','Player']];
            if(byDistance)headers.push(['distance','Distance']);
            if(!isTribe)headers.push(['tribe','Tribe']);
            headers.push(['total','Combined total'],['loot','Plundered record'],['villages','Villages plundered'],['scavenge','Scavenged record']);
            if(isTribe)headers.push(['members',preview?'Players loaded':'Players listed']);
            else headers.push(['oda','ODA'],['odd','ODD'],['ods','ODS'],['odTotal','OD total']);
            for(const [key,title] of headers){
                const help=Object.hasOwn(DEFEATED_PATHS,key)?model.odHint:'';
                columns.header(hr,columnState,key,title,preview||key==='villages'&&!model.includeVillages,help);
            }
            const body=add('tbody',undefined,table);let selfRow=null;
            const link=(cell,record)=>{cell.classList.add('nowrap','sg-name');if(record?.href){const a=add('a',record.name,cell);a.href=record.href;a.classList.add(...(record.classes||[]));}else cell.textContent='—';};
            const number=(row,key)=>{
                if(!preview)return withPercentage(row[key],max[key]);
                if(isTribe)return '≥ '+row[key].toLocaleString();
                if(key!=='total'&&row.pending?.[key])return '…';
                return (key==='total'&&row.pending?.total?'≥ ':'')+row[key].toLocaleString();
            };
            const metric={total:'Total resources',loot:'Plundered resources',scavenge:'Scavenged resources',villages:'Villages plundered',
                points:'Player points',oda:'Opponents defeated attacking',odd:'Opponents defeated defending',ods:'Opponents defeated supporting',odTotal:'Total opponents defeated'};
            const change=(cell,row,kind)=>{
                const delta=model.changes?.[viewName].get(String(row.id));if(!delta)return;
                const value=delta[kind==='rank'?'rankDelta':kind+'Delta'];
                const score=PLAYER_SNAPSHOT_SCORES.includes(kind);
                if(score&&!Number.isSafeInteger(value))return;
                const text=delta.isNew?'New':kind==='rank'?(value>0?'↑'+value.toLocaleString():value<0?'↓'+(-value).toLocaleString():'='):(value>0?'+':'')+value.toLocaleString();
                const label=delta.isNew?'New entry since the previous complete snapshot':kind==='rank'?(value>0?`Rank improved by ${value}`:value<0?`Rank fell by ${-value}`:'Rank unchanged'):`${metric[kind]} changed by ${value>0?'+':''}${value.toLocaleString()}`;
                const indicator=add('small',' '+text,cell);indicator.dataset.role=kind+'-change';indicator.setAttribute('aria-label',label);indicator.style.cssText='display:block;font-weight:normal;white-space:nowrap;';
                if((kind==='rank'||score)&&!delta.isNew&&value!==0)indicator.style.color=value>0?'#006400':'#b00020';
            };
            const scoreCell=(row,key,tr)=>{
                const available=validSnapshotScore(row[key]);
                const cell=add('td',preview&&!model.stopped?'…':available?row[key].toLocaleString():'—',tr);
                cell.dataset.role=key==='points'?'player-points':key;
                cell.classList.add('nowrap');
                cell.style.cssText='text-align:right;font-variant-numeric:tabular-nums;';
                if(!preview&&!available)cell.setAttribute('aria-label',metric[key]+' unavailable');
                if(available)change(cell,row,key);
            };
            for(const row of entries.slice(page*pageSize,(page+1)*pageSize)){
                const tr=add('tr',undefined,body);
                if(isTribe&&viewer?.ally&&String(viewer.ally)!=='0'&&row.id===String(viewer.ally)){tr.className='lit2';tr.setAttribute('aria-label','Your tribe');tr.tabIndex=-1;selfRow=tr;}
                else if(!isTribe&&viewer&&row.id===String(viewer.id)){tr.className='lit';tr.setAttribute('aria-label','Your player');tr.tabIndex=-1;selfRow=tr;}
                else if(!isTribe&&viewer?.ally&&String(viewer.ally)!=='0'&&row.tribe?.id===String(viewer.ally)){tr.className='lit2';tr.setAttribute('aria-label','Your tribe');}
                const rankCell=add('td',preview?'—':String(row.rank),tr);if(!byDistance)change(rankCell,row,'rank');
                if(!isTribe)scoreCell(row,'points',tr);
                link(add('td',undefined,tr),row);
                if(byDistance){
                    const distance=add('td',row.distance.toFixed(2),tr);
                    distance.dataset.role='distance';distance.style.textAlign='right';
                }
                if(!isTribe)link(add('td',undefined,tr),row.tribe);
                const total=add('td',undefined,tr);total.classList.add('nowrap');add('strong',number(row,'total'),total);
                change(total,row,'total');
                const loot=add('td',number(row,'loot'),tr);loot.classList.add('nowrap');
                if(!isTribe&&!row.pending?.loot)dates.attach(loot,'Plundered',row.lootDate);
                change(loot,row,'loot');
                const villagePending=preview&&!isTribe&&row.pending?.villages;
                const villageText=!model.includeVillages?'Not loaded':villagePending?'…':(preview&&isTribe?'≥ ':'')+row.villages.toLocaleString();
                const villageDetail=!model.includeVillages?'Village counts not loaded.':villagePending?'Village record pending.':isTribe?`Members' village records: ${row.villages.toLocaleString()} · Mixed dates.`:`Village record: ${row.villages.toLocaleString()} · ${row.villagesDate}`;
                const villages=add('td',villageText,tr);villages.classList.add('nowrap');villages.setAttribute('aria-label',villageDetail);
                if(!isTribe&&model.includeVillages&&!villagePending)dates.attach(villages,'Villages plundered',row.villagesDate);
                if(model.includeVillages)change(villages,row,'villages');
                const scavenge=add('td',number(row,'scavenge'),tr);scavenge.classList.add('nowrap');
                if(!isTribe&&!row.pending?.scavenge)dates.attach(scavenge,'Scavenged',row.scavengeDate);
                change(scavenge,row,'scavenge');
                if(isTribe)add('td',String(row.members),tr);
                else for(const key of Object.keys(DEFEATED_PATHS))scoreCell(row,key,tr);
            }
            const browse=add('div',undefined,controls);browse.style.cssText='display:flex;align-items:center;gap:5px;white-space:nowrap;flex-wrap:wrap;';
            const prev=add('button','Previous',browse);prev.type='button';prev.dataset.action='previous';prev.disabled=page===0;prev.onclick=()=>{page--;render();};
            const next=add('button','Next',browse);next.type='button';next.dataset.action='next';next.disabled=page+1>=pages;next.onclick=()=>{page++;render();};
            const sizeLabel=add('label',' Per page ',controls),size=add('select',undefined,sizeLabel);size.dataset.field='page-size';size.name='sg-page-size';
            size.setAttribute('aria-label',isTribe?'Tribes per page':'Players per page');
            for(const count of [25,50,100,250]){const option=add('option',String(count),size);option.value=String(count);}size.value=String(pageSize);size.onchange=()=>{const value=Number(size.value);if([25,50,100,250].includes(value)){pageSize=value;page=0;saveSettings();render();}};
            const jump=add('form',undefined,browse);jump.dataset.role='page-jump';jump.style.cssText='display:flex;gap:4px;align-items:center;';jump.autocomplete='off';
            const jumpLabel=add('label',preview?'Preview page':'Page',jump),input=add('input',undefined,jumpLabel);input.type='number';input.min='1';input.max=String(pages);input.step='1';input.value=String(page+1);input.dataset.field='page-number';input.name='sg-page-number';input.autocomplete='off';input.style.width='4.4em';
            input.setAttribute('aria-label','Go to page');
            add('span','of '+pages,jump);
            const go=add('button','Go',jump);go.type='submit';go.dataset.action='go';
            browse.append(next);
            for(const button of [prev,next]){
                button.setAttribute('aria-label',button.textContent+' page');
                const text=button.textContent;button.textContent='';
                add('span',text,button);
            }
            self.textContent=isTribe?'Go to your tribe':'Go to yourself';self.disabled=viewerIndex<0;if(!self.disabled)clearPanelTooltip(self);else self.removeAttribute('title');
            if(self.disabled)self.title=viewerHidden?`${isTribe?'Your tribe':'Your player'} is hidden by the current filters.`:isTribe?(!viewer?.ally||String(viewer.ally)==='0'?'Current tribe identity is unavailable.':preview?'Your tribe has not loaded yet.':'Your tribe is not listed in these records.'):(viewer?.id==null?'Current player identity is unavailable.':preview?'Your player has not loaded yet.':'Your player is not listed in these records.');
            self.onclick=()=>{if(viewerIndex<0)return;page=Math.floor(viewerIndex/pageSize);const row=render();row?.scrollIntoView?.({block:'center',behavior:'smooth'});row?.focus({preventScroll:true});};
            if(search.value!==drafts[viewName])search.value=drafts[viewName];search.placeholder=isTribe?'Tribe tag':'Player or tribe';clearSearch.disabled=!drafts[viewName]&&!queries[viewName]&&!columns.hasFilters(viewName);
            const error=add('span','',controls);error.dataset.role='page-error';error.setAttribute('role','alert');
            jump.noValidate=true;jump.onsubmit=event=>{event.preventDefault();const value=Number(input.value);if(!input.value.trim()||!Number.isInteger(value)||value<1||value>pages){error.textContent=` Enter a whole page number between 1 and ${pages}.`;return;}page=value-1;render();};
            if(restoreSearchFocus){search.focus({preventScroll:true});if(caret[0]!==null)search.setSelectionRange(Math.min(caret[0],search.value.length),Math.min(caret[1],search.value.length));}
            refreshPanelTooltips();return selfRow;
        };
        only.onchange=()=>{tribeOnly=only.checked;page=0;saveSettings();render();};
        continentSelect.onchange=()=>{selectedContinent=continentSelect.value;page=0;render();};
        distanceEnabled.onchange=()=>{
            page=0;render();
            if(!radius.disabled){radius.focus();radius.select();}
        };
        radius.oninput=()=>{page=0;render();};
        tribeSelect.onchange=()=>{selectedTribe=tribeSelect.value;page=0;saveSettings();render();};
        view.onchange=()=>{if(model&&model.datasets[view.value]){viewName=view.value;page=0;saveSettings();render();}};
        const install=prepared=>{model=prepared;if(model.complete)lastComplete=model;updateSnapshotInfo();updateToday();render();updateActions();};
        const stop=()=>{clearTicker();controller?.abort();todayController?.abort();continentController?.abort();editionControls.abort();if(todayPhase==='loading')setToday('unavailable',null,'Today loading was cancelled.');};cancel.onclick=stop;close.onclick=()=>{columns.close();dates.hide();editionControls.close();epoch++;todayEpoch++;stop();if(worldTimer!==null)window.clearTimeout(worldTimer);worldTimer=null;panel.remove();};
        const refreshContinents=async(runController,active)=>{
            ++continentVersion;continentPhase='loading';continentError='';updateContinents();
            try{
                await waitForPanelPace(runController.signal,requestDelay);aborted(runController.signal);
                const index=await continentLoader({url:new URL('/map/village.txt',currentURL).href,fetch:sharedFetch,signal:runController.signal});aborted(runController.signal);if(!active())return;
                const loadedAt=Date.now();continentIndex={...index,loadedAt};continentPhase='ready';page=0;render();
                try{await continentCache.write(currentURL,index,loadedAt,{signal:runController.signal});}
                catch(error){if(runController.signal.aborted)throw error;if(active())continentError='Not saved: '+error.message;}
            }catch(error){if(active()||panel.isConnected&&runController.signal.aborted){continentPhase=continentIndex?'ready':'idle';continentError=(continentIndex?'Stale · ':'')+(runController.signal.aborted?'Continent loading cancelled.':'Continent load failed: '+error.message);}}
            finally{if(panel.isConnected){if(continentPhase==='loading')continentPhase=continentIndex?'ready':'idle';updateContinents();}}
        };
        continentRefresh.onclick=async()=>{
            if(controller||todayController||continentController||editionControls.busy||!panel.isConnected)return;
            if(EDITION.worldRefreshInterval&&!lastComplete){continentError='Load rankings first; their collection includes map data.';updateContinents();return;}
            const runController=new AbortController();continentController=runController;updateActions();
            const active=()=>panel.isConnected&&continentController===runController&&!runController.signal.aborted;
            try{if(EDITION.worldRefreshInterval)await claimWorldRefresh(runController.signal);await refreshContinents(runController,active);}catch(error){if(panel.isConnected){continentError=error.message;updateContinents();}}finally{if(continentController===runController)continentController=null;if(panel.isConnected)updateActions();}
        };
        const startToday=async()=>{
            if(controller||todayController||continentController||editionControls.busy||!panel.isConnected)return;
            const runEpoch=epoch,token=++todayEpoch,runDelay=requestDelay,runController=new AbortController();todayController=runController;todayEnabled=true;setToday('loading');updateActions();
            const current=()=>panel.isConnected&&epoch===runEpoch&&todayEpoch===token&&todayController===runController&&!runController.signal.aborted;
            try{
                if(lastFetchStartedAt!==null&&window.performance.now()-lastFetchStartedAt<runDelay)await waitForPanelPace(runController.signal,runDelay);
                aborted(runController.signal);
                const data=await todayLoader({url:window.location.href,delay:runDelay,fetch:sharedFetch,parseHTML:html=>new window.DOMParser().parseFromString(html,'text/html'),signal:runController.signal,clock:()=>window.performance.now()});
                if(current())setToday('ready',data);
            }catch(error){if(panel.isConnected&&epoch===runEpoch&&todayEpoch===token)setToday('unavailable',null,runController.signal.aborted?'Today loading was cancelled.':error.message);}
            finally{if(todayController===runController)todayController=null;if(panel.isConnected&&epoch===runEpoch&&todayEpoch===token)updateActions();}
        };
        todayRefresh.onclick=startToday;
        const startLoad=async()=>{
            if(controller||todayController||continentController||editionControls.busy)return;
            const runEpoch=++epoch,runIncludeVillages=includeVillages.checked,runDelay=requestDelay,runMaximum=requestMaximum;notice('');refreshing=Boolean(lastComplete);
            const todayToken=++todayEpoch,todayValues=new Map();let todayFailed=false;setToday('loading');
            if(!lastComplete){model=null;render();snapshotInfo.hidden=true;}
            controller=new AbortController();const runController=controller,startedAt=window.performance.now();updateActions();updateSnapshotInfo();
            const elapsed=()=>formatDuration(window.performance.now()-startedAt);let progressText=refreshing?'Refreshing rankings; displaying the previous complete snapshot.':'Starting ranking load.';
            const active=()=>panel.isConnected&&epoch===runEpoch&&controller===runController&&!runController.signal.aborted;
            const updateStatus=()=>{if(active())status.textContent=`${progressText} Elapsed: ${elapsed()}.`;};
            clearTicker();ticker=window.setInterval(updateStatus,1000);updateStatus();
            try {
                if(lastFetchStartedAt!==null&&window.performance.now()-lastFetchStartedAt<runDelay)await waitForPanelPace(runController.signal,runDelay);
                aborted(runController.signal);
                const current=new URL(window.location.href);
                if(current.pathname!=='/game.php'||current.searchParams.get('screen')!=='ranking'||current.searchParams.get('mode')!=='in_a_day')throw new Error('Open Rankings → In a day before running this script.');
                if(EDITION.worldRefreshInterval)await claimWorldRefresh(runController.signal);
                const options={url:current.href,includeVillages:runIncludeVillages,delay:runDelay,concurrency:runMaximum,fetch:sharedFetch,parseHTML:html=>new window.DOMParser().parseFromString(html,'text/html'),signal:runController.signal,onFirstPage:({type,document:sourceDocument})=>{
                    if(!active()||todayEpoch!==todayToken||todayFailed||!TYPES.includes(type))return;
                    try{todayValues.set(type,parsePersonalToday(sourceDocument,type));todayEnabled=true;updateToday();if(todayValues.size===TYPES.length)setToday('ready',pairPersonalToday(todayValues));}
                    catch(error){todayFailed=true;setToday('unavailable',null,error.message);}
                },onProgress:p=>{
                    if(p.phase==='discover')progressText=`Discovering page totals: ${CATEGORY_NAMES[p.type]}; ${p.requests} requests made.`;
                    else {const reason=p.unknownReasons?.length?` Totals unavailable: ${p.unknownReasons.map(item=>`${CATEGORY_NAMES[item.type]} (${item.code} at offset ${item.offset})`).join('; ')}.`:'';progressText=`Loading ${CATEGORY_NAMES[p.type]}: ${p.pages} of ${p.totalPages===null?'unknown':p.totalPages} pages; overall ${p.overallPages} of ${p.overallTotalPages===null?'unknown':p.overallTotalPages} pages; ${p.players} records in this category.${reason}`;}
                    if(p.categoryProgress?.length){
                        const counts=p.categoryProgress.map(item=>`${CATEGORY_NAMES[item.type]}: ${item.pages||0} of ${(item.total??item.totalPages)==null?'unknown':(item.total??item.totalPages)} pages${item.done?' (complete)':''}`).join('; ');
                        progressText=`${p.phase==='discover'?'Discovering page totals':'Loading'} — ${counts}; overall ${p.overallPages||0} of ${p.overallTotalPages==null?'unknown':p.overallTotalPages} pages.${p.phase==='discover'?` ${p.requests} requests made.`:''}`;
                        if(p.unknownReasons?.length)progressText+=` Totals unavailable: ${p.unknownReasons.map(item=>`${CATEGORY_NAMES[item.type]} (${item.code} at offset ${item.offset})`).join('; ')}.`;
                    }
                    updateStatus();
                }};
                if(!lastComplete)options.onPreview=snapshot=>{if(active()&&snapshot.complete===false){install(prepare(snapshot.rows,{complete:false,cached:false,loadedAt:null,stopped:false,includeVillages:runIncludeVillages}));}};
                let rows=await loader(options);aborted(runController.signal);if(!active())return;
                // Resource-only world loads still need one personal village page, not its full ranking.
                if(!runIncludeVillages&&!todayFailed&&todayValues.has('scavenge')&&todayValues.has('loot_res')&&!todayValues.has('loot_vil')){
                    progressText='Loading your villages plundered today.';updateStatus();
                    try{
                        if(lastFetchStartedAt!==null&&window.performance.now()-lastFetchStartedAt<runDelay)await waitForPanelPace(runController.signal,runDelay);
                        aborted(runController.signal);
                        const data=await todayLoader({url:current.href,delay:runDelay,initialValues:todayValues,fetch:sharedFetch,parseHTML:html=>new window.DOMParser().parseFromString(html,'text/html'),signal:runController.signal,clock:()=>window.performance.now()});
                        if(active()&&todayEpoch===todayToken)setToday('ready',data);
                    }catch(error){if(runController.signal.aborted)throw error;todayFailed=true;if(active()&&todayEpoch===todayToken)setToday('unavailable',null,error.message);}
                }
                aborted(runController.signal);if(!active())return;
                // Serialize the optional map reads under the same world admission and start gate.
                // Keep failures isolated to their own column and missing observations distinct from zero.
                const unavailable=[];
                if(rows.length){
                    rows=rows.map(row=>({...row}));
                    const labels={points:'Player points',oda:'ODA',odd:'ODD',ods:'ODS',odTotal:'OD total'};
                    for(const field of PLAYER_SNAPSHOT_SCORES){
                        progressText='Loading '+labels[field]+'.';updateStatus();
                        await waitForPanelPace(runController.signal,runDelay);
                        aborted(runController.signal);if(!active())return;
                        const path=field==='points'?'/map/player.txt':DEFEATED_PATHS[field];
                        const request={field,url:new URL(path,currentURL).href,fetch:sharedFetch,signal:runController.signal};
                        let scores;
                        try{
                            scores=await (field==='points'?loadPlayerPoints(request):loadDefeated(request));
                        }catch(error){
                            if(runController.signal.aborted)throw error;
                            unavailable.push(labels[field]+' unavailable.');
                        }
                        aborted(runController.signal);if(!active())return;
                        for(const row of rows)row[field]=scores?.get(row.id)??null;
                    }
                }
                const baseline=lastComplete?.complete&&lastComplete.includeVillages===runIncludeVillages?{rows:lastComplete.rows,loadedAt:lastComplete.loadedAt,includeVillages:runIncludeVillages,saved:lastComplete.saved}:null;
                const loadedAt=Date.now();let prepared=prepare(rows,{complete:true,cached:false,loadedAt,saved:false,includeVillages:runIncludeVillages,previous:baseline});
                progressText='Saving complete ranking snapshot.';updateStatus();
                try {const written=await cache.write(current.href,rows,loadedAt,{complete:true,includeVillages:runIncludeVillages,signal:runController.signal});prepared=prepare(rows,{complete:true,cached:false,loadedAt,saved:true,includeVillages:runIncludeVillages,previous:written&&Object.hasOwn(written,'previous')?written.previous:baseline});}
                catch(error){if(runController.signal.aborted)throw error;notice(`Cache could not be saved: ${error.message}. Fresh results are available; any previous saved snapshot remains unchanged.`);}
                aborted(runController.signal);if(!active())return;
                refreshing=false;install(prepared);clearTicker();
                status.textContent=`Complete: ${rows.length.toLocaleString()} players. Loaded in ${elapsed()} (${runDelay} ms interval; max ${runMaximum} requests).${unavailable.length?' '+unavailable.join(' '):''}`;
                await refreshContinents(runController,active);
            } catch(error) {
                clearTicker();refreshing=false;
                if(panel.isConnected&&epoch===runEpoch){if(model&&!model.complete)model.stopped=true;updateSnapshotInfo();const retained=lastComplete?' Previous complete snapshot remains displayed.':model?' Incomplete preview remains displayed; no complete snapshot was saved.':' No ranking produced.';status.textContent=runController.signal.aborted?`Cancelled after ${elapsed()}.${retained}`:`No ranking produced after ${elapsed()}: ${error.message}.${retained}`;}
            } finally {clearTicker();if(panel.isConnected&&epoch===runEpoch&&todayEpoch===todayToken&&todayPhase==='loading')setToday('unavailable',null,'All current-day scores were not available from this load.');if(controller===runController)controller=null;updateActions();}
        };
        load.onclick=startLoad;refresh.onclick=startLoad;
        (document.getElementById('content_value')||document.body).prepend(panel);
        showPagePoints(window,panel,pagePoints);
        updateActions();
        if(EDITION.worldRefreshInterval)worldGate.read().then(state=>{if(!panel.isConnected)return;worldNextAllowedAt=Math.max(worldNextAllowedAt,state.nextAllowedAt);worldGatePending=false;scheduleWorldAvailability();updateActions();},error=>{if(panel.isConnected){worldGatePending=false;worldGateError=error.message;updateActions();}});
        const restoreCached=async(startup=false)=>{
            const hydrationEpoch=epoch,requested=includeVillages.checked;
            try {
                let saved=await cache.read(currentURL,{includeVillages:requested});
                if(startup&&!saved&&requested&&panel.isConnected&&epoch===hydrationEpoch&&!controller)saved=await cache.read(currentURL,{includeVillages:false});
                if(!saved||!panel.isConnected||epoch!==hydrationEpoch||controller)return;
                install(prepare(saved.rows,{complete:true,cached:true,loadedAt:saved.loadedAt,saved:true,includeVillages:saved.includeVillages!==false,previous:saved.previous}));
                status.textContent=`Cached · ${saved.rows.length.toLocaleString()} players`;
            } catch(error){if(panel.isConnected&&epoch===hydrationEpoch&&!controller)notice(`Saved rankings unavailable: ${error.message}. Manual loading is still available.`);}
        };
        includeVillages.onchange=()=>{if(controller||todayController||continentController||editionControls.busy)return;saveSettings();epoch++;updateSnapshotInfo();restoreCached();};
        const localContinentVersion=continentVersion;
        Promise.resolve().then(()=>continentCache.read(currentURL)).then(saved=>{if(!saved||!panel.isConnected||continentVersion!==localContinentVersion)return;continentIndex=saved;continentPhase='ready';page=0;render();},error=>{if(panel.isConnected&&continentVersion===localContinentVersion){continentError='Saved continents unavailable: '+error.message;updateContinents();}});
        const initialEpoch=epoch,initialTodayEpoch=todayEpoch;updateTribeFilter();updateToday();render();restoreCached(true).then(()=>{if(EDITION.automaticToday&&nativeTodayContext&&panel.isConnected&&epoch===initialEpoch&&todayEpoch===initialTodayEpoch&&!controller&&!todayController)startToday();});
        editionControls.mounted();
    }
    // Source: src/shared/exports.js
    if (typeof module !== 'undefined' && module.exports) module.exports = {sortRankingRows, defaultSortDirection, parseScore, gameURL, parsePage, combine, aggregateTribes, compareSnapshots, loadRankings, createRankingCache, parsePersonalToday, loadPersonalToday, parsePlayerPoints, loadPlayerPoints, DEFEATED_PATHS, parseDefeated, loadDefeated, nearestVillageDistances, parseContinentVillages, loadContinents, createContinentCache, createWorldRefreshGate, mount};
    // Source: src/entries/development.js
    else mount(window,undefined,undefined,undefined,entryUpdate);
}());
