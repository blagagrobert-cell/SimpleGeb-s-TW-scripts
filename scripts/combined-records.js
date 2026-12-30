/* Simple Geb — Tribal Chronicle v0.15.0
 * Development build. The optional hosted entry resolves a public GitHub release and loads it through jsDelivr.
 * Same-origin game reads cover rankings, personal scores and public map exports.
 * At least 300 ms between starts, up to 3 concurrent requests. Limits pending review.
 * Refresh today is manual and independent of the hourly world cooldown. Visible scores can update locally.
 * No automatic game actions. Records may come from different days.
 * Generated file. Edit src/ modules and run npm run build.
 */
(function () {
    'use strict';
    const VERSION='0.15.0';
    const EDITION=Object.freeze({"maximumConcurrency":3,"minimumDelay":300,"settingsNamespace":"sg-combined-records:settings:v1","worldRefreshInterval":3600000});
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
            window.alert('Could not load the latest version of Tribal Chronicle. '+(error?.message||'Unknown loading error.'));
        }).finally(()=>{
            window.clearTimeout(timer);
            if(script){script.onload=script.onerror=null;script.remove();}
            if(window[LATEST_LAUNCH_KEY]===state)delete window[LATEST_LAUNCH_KEY];
        });
    }
    // Source: src/development/panel-update.js
    function updateMounted(document,state){
        const replacement=document.getElementById('sg-combined-records');
        return !state.cancelled&&replacement!==state.panel&&state.mounted===replacement&&
            replacement?.querySelector('[data-role="version"]')?.textContent===`v${state.version}`;
    }
    function prepareExistingPanel(window,existing,launchContext){
        if(!launchContext||window[UPDATE_LAUNCH_KEY]!==launchContext||launchContext.cancelled||launchContext.panel!==existing){
            existing.scrollIntoView?.();return false;
        }
        // Keep the previous panel connected until the replacement acknowledges its mount.
        // Detaching early would dispose its timer, tab channel and native score observer.
        const id=existing.id,hidden=existing.hidden;
        existing.removeAttribute('id');existing.hidden=true;
        const finish=accepted=>{
            if(accepted||launchContext.closedByUser){existing.remove();return;}
            window.document.getElementById(id)?.remove();
            existing.id=id;existing.hidden=hidden;
        };
        if(launchContext.deferRemoval)launchContext.finishHandoff=finish;
        // Older updaters check the same receipt but cannot call finishHandoff.
        else window.queueMicrotask(()=>finish(updateMounted(window.document,launchContext)));
        return true;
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
            const control=new AbortController(),state={panel,cancelled:false,version:null,deferRemoval:true};updateController=control;window[UPDATE_LAUNCH_KEY]=state;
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
                await new Promise((resolve,reject)=>{
                    script=document.createElement('script');script[UPDATE_LAUNCH_KEY]=state;
                    script.src=prefix+'scripts/combined-records.js';script.crossOrigin='anonymous';script.referrerPolicy='no-referrer';
                    script.onload=()=>updateMounted(document,state)?resolve():reject(Error('The new script could not replace the panel.'));
                    script.onerror=()=>reject(Error('The updated script could not load.'));
                    document.head.appendChild(script);
                });
            };
            try{
                await Promise.race([perform(),timeout]);
                state.finishHandoff?.(true);
            }catch(error){
                state.finishHandoff?.(false);
                if(!panelClosed&&!state.closedByUser){
                    if(!panel.isConnected){
                        document.getElementById('sg-combined-records')?.remove();
                        (document.getElementById('content_value')||document.body).prepend(panel);
                    }
                    updateStatus.textContent=control.signal.aborted?'Update cancelled or timed out.':`Update failed: ${error.message}`;
                }
                state.cancelled=true;control.abort();
            }finally{
                state.finishHandoff=null;state.panel=null;
                window.clearTimeout(timer);control.signal.removeEventListener('abort',abortedUpdate);
                if(script){script.onload=script.onerror=null;script.remove();}
                if(window[UPDATE_LAUNCH_KEY]===state)delete window[UPDATE_LAUNCH_KEY];
                if(updateController===control)updateController=null;
                onActions();
            }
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
        if(!Number.isFinite(requestedDelay)||requestedDelay<0)throw new Error('Invalid request interval.');
        return Math.max(EDITION.minimumDelay,requestedDelay);
    }
    // Source: src/shared/core.js
    const TYPES = ['scavenge', 'loot_res', 'loot_vil'];
    const RECORD_FIELDS = {scavenge:'scavenge',loot_res:'loot',loot_vil:'villages'};
    const CATEGORY_NAMES = {scavenge:'scavenging', loot_res:'plundered resources', loot_vil:'villages plundered'};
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
    // Only rank exact totals. The saved partial and the Full roster must
    // retain their own order, ranks and comparison history.
    function provisionalRanking(rows){
        const verified=[],unknown=[];
        for(const row of rows){
            const exact=row.pending?.total===false&&validSnapshotScore(row.loot)&&validSnapshotScore(row.scavenge);
            (exact?verified:unknown).push({...row,rank:null});
        }
        // Both the collector and the cache deliver descending total order.
        verified.forEach((row,i)=>{
            row.rank=i&&row.total===verified[i-1].total?verified[i-1].rank:i+1;
        });
        return {players:verified.concat(unknown),verified:verified.length};
    }
    function aggregateTribes(rows) {
        const tribes = new Map();
        for (const row of rows) {
            if (!row.tribe || !row.tribe.id || String(row.tribe.id) === '0') continue;
            const id = String(row.tribe.id);
            const tribe = tribes.get(id) || {...row.tribe, id, scavenge:0, loot:0, total:0, villages:0, members:0};
            for (const key of ['scavenge','loot','total','villages']) {
                // A missing component in a partial view contributes only a lower bound.
                if(row[key]===null&&row.pending?.[key]===true)continue;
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
        if (!/^(?:\d+|\d{1,3}([.,\p{Zs}])\d{3}(?:\1\d{3})*)$/u.test(text)) throw new Error('Invalid resource score.');
        const n = Number(text.replace(/[.,\p{Zs}]/gu, ''));
        if (!Number.isSafeInteger(n) || n < 0) throw new Error('Resource score is outside the supported range.');
        return n;
    }
    // textContent includes concealed digits. DOMParser responses have no live
    // stylesheets, so only inspect explicit attributes and inline styles there.
    function hiddenScoreText(element,visible) {
        const view=element.isConnected&&element.ownerDocument?.defaultView;
        const hidden=node=>{
            if(node.hasAttribute?.('hidden') || node.getAttribute?.('aria-hidden')?.trim().toLowerCase()==='true' ||
                ['SCRIPT','STYLE','NOSCRIPT'].includes(node.tagName))return true;
            const style=view?view.getComputedStyle(node):node.hasAttribute?.('style')?node.style:null;
            return style && (/^none$/i.test(style.display) || /^(hidden|collapse)$/i.test(style.visibility) ||
                /^hidden$/i.test(style.contentVisibility) || Number.parseFloat(style.opacity)<=0);
        };
        // Rank and score cells share their row, table and page ancestors.
        for(let node=element;node&&!visible?.has(node);node=node.parentElement){
            if(hidden(node))return true;
            visible?.add(node);
        }
        if(element.childElementCount)for(const child of element.querySelectorAll('*')){
            // A line break would concatenate separate values in textContent.
            if(child.tagName==='BR'||child.tagName==='HR'||hidden(child))return true;
            // Detached HTML has no computed style. Never merge digit fragments
            // inside a nested element with digits outside it. Native thousands
            // separators and a single wrapper around the full number are fine.
            if(!view&&/\d/.test(child.textContent)&&child.textContent.trim()!==element.textContent.trim())return true;
        }
        return false;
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
    // DOMParser silently closes tables at EOF. An occupied ranking also
    // needs complete navigation before a missing forward link can mean "end".
    function closedRankingTables(html,requireNavigation) {
        const markup=html.replace(/<!--[\s\S]*?(?:-->|$)|<(script|style)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi,'');
        const table=/<table\b[^>]*\sid\s*=\s*(?:"in_a_day_ranking_table"|'in_a_day_ranking_table'|in_a_day_ranking_table(?=[\s>]))[^>]*>/i.exec(markup);
        if(!table)return false;
        const tags=/<table\b[^>]*>|<\/table\s*>/gi;
        tags.lastIndex=table.index+table[0].length;
        if(tags.exec(markup)?.[0][1]!=='/')return false;
        if(!requireNavigation)return true;
        const navigation=tags.exec(markup);
        if(!navigation||navigation[0][1]==='/')return false;
        let depth=1;
        while(depth){
            const tag=tags.exec(markup);
            if(!tag)return false;
            depth+=tag[0][1]==='/'?-1:1;
        }
        return true;
    }
    function checkGameAccess(document) {
        if(document.querySelector('#bot_check, #bot_protection, .g-recaptcha, iframe[src*="captcha"], #login_form, input[type="password"], .error_box')){
            const error=new Error('Game returned a login, verification or error page. Stop and check the game.');
            error.code='ACCESS_DENIED';
            throw error;
        }
    }
    function parsePage(document, base, type, probe = false, pageSize = null, allowShortFirst = false) {
        checkGameAccess(document);
        const select = [...document.querySelectorAll('select')].find(el => el.querySelector('option[value="scavenge"], option[value="loot_res"], option[value="loot_vil"]'));
        // Check the category before accepting even an empty ranking.
        if (select && !select.querySelector(`option[value="${type}"]`)) throw new Error(`${CATEGORY_NAMES[type]} ranking is unavailable on this world.`);
        if (select && select.value !== type) throw new Error('Ranking response displays a different category.');
        const table = document.querySelector('#in_a_day_ranking_table');
        const [header,...body] = table ? table.querySelectorAll('tr') : [];
        if (!header || header.children.length !== 5 || ![...header.children].every(cell=>cell.tagName==='TH')) {
            const error=new Error('Unsupported or unavailable ranking layout.');error.code='UNSUPPORTED_RANKING_LAYOUT';throw error;
        }
        if (!select) throw new Error(`${CATEGORY_NAMES[type]} ranking is unavailable on this world.`);
        const rows = [], visible = new Set();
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
            if(hiddenScoreText(cells[0],visible)||hiddenScoreText(cells[3],visible))throw new Error('Hidden or ambiguous ranking position or score.');
            const rankText=cells[0].textContent.trim();
            let sourceRank=null;
            try {sourceRank=parseScore(rankText);} catch (_) { /* Non-numeric positions cannot establish ordinal evidence. */ }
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
        const nextOffset = candidates.length ? Math.min(...candidates) : null;
        // Never follow a chain of empty pages. The loader may check one
        // mechanical link to distinguish an empty boundary from a hole.
        if(!rows.length)return {rows,ordinal:false,actualOffset:null,next:null,empty:true,followingOffset:nextOffset};
        const step=pageSize === null ? rows.length : pageSize;
        // Only the loader may request a fresh first page to prove a one-row gap.
        const shortFirst=allowShortFirst&&offset===0&&pageSize===null&&nextOffset===rows.length+1;
        if (!shortFirst && nextOffset !== null && (rows.length>step || nextOffset !== navigationOffset + step)) {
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
    function retryAfterDelay(response,now) {
        const value=response?.headers?.get?.('Retry-After')?.trim();
        if(!value)return 0;
        if(/^\d+(?:\.\d+)?$/.test(value))return Math.ceil(Number(value)*1000);
        // An HTTP-date uses the server clock. Project its delay onto the
        // browser clock only after subtracting the response's own Date.
        const issued=Date.parse(response.headers.get('Date'));
        return Date.parse(value)-(Number.isFinite(issued)?issued:now);
    }
    // Both editions and all collection actions on this origin share the
    // requested deadline. Keep only the timestamp, even if the request fails.
    function createServerPause(window,changed) {
        const key='sg-combined-records:retry-after:v1',memory=Symbol.for(key);
        const page=window.document;
        const valid=value=>Number.isSafeInteger(value)&&value>0&&Number.isFinite(new Date(value).getTime());
        const extend=until=>{
            if(!valid(until)||until<=Date.now()||until<=(page[memory]||0))return false;
            page[memory]=until;
            return true;
        };
        const read=()=>{
            try{extend(Number(window.localStorage.getItem(key)));}catch{/* Stay on this page if storage is unavailable. */}
        };
        const storage=event=>{
            if(event.key===key&&extend(Number(event.newValue)))changed();
        };
        read();
        window.addEventListener('storage',storage);
        return {
            remaining(now=Date.now()){return Math.max(0,(page[memory]||0)-now);},
            blocked(){read();return page[memory]>Date.now();},
            observe(response){
                const now=Date.now(),delay=retryAfterDelay(response,now);
                if(!(delay>0))return;
                read();
                if(!extend(now+delay))return;
                try{window.localStorage.setItem(key,String(page[memory]));}catch{/* The page still enforces the pause. */}
                changed();
            },
            close(){window.removeEventListener('storage',storage);}
        };
    }
    // The active game page can contain dormant login controls and unrelated
    // error boxes. Only an active prompt should stop a user-initiated read.
    function checkActiveGameAccess(document) {
        const markers='#bot_check, #bot_protection, .g-recaptcha, iframe[src*="captcha" i], #login_form, form[action*="login" i] input[type="password"]';
        const visible=element=>{
            for(let node=element;node;node=node.parentElement){
                if(node.hidden||node.getAttribute('aria-hidden')==='true')return false;
                const style=document.defaultView.getComputedStyle(node);
                if(style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse'||
                    style.contentVisibility==='hidden'||Number.parseFloat(style.opacity)===0)return false;
            }
            return true;
        };
        for(const element of document.querySelectorAll(markers)){
            if(visible(element))throw Object.assign(new Error('Login or verification required. Check the game before refreshing.'),{code:'ACCESS_DENIED'});
        }
    }
    function recoveryDelay(error,attempt,timedOut,now=Date.now()) {
        if(attempt>=2)return null;
        if(!timedOut&&error?.name!=='TypeError'&&!error?.transientResponse)return null;
        const retryAfter=retryAfterDelay(error?.transientResponse,now);
        if(!Number.isFinite(retryAfter)||retryAfter>60000)return null;
        return Math.max(1000*2**attempt,retryAfter,0);
    }
    // One deadline covers the request, its body and any rejected-body cleanup.
    // A fatal response stops the pool immediately. Keep its original error and
    // wait for cleanup only until the caller cancels or the attempt expires.
    function rankingAttempt(runSignal,callerSignal) {
        const controller=new AbortController();
        const abort=()=>controller.abort();
        let timedOut=false,interrupt;
        runSignal.addEventListener('abort',abort,{once:true});
        const timer=setTimeout(()=>{timedOut=true;abort();interrupt?.();},REQUEST_TIMEOUT_MS);
        return {
            signal:controller.signal,
            get timedOut(){return timedOut;},
            async cancelBody(response){
                abort();
                if(!response?.body?.cancel)return true;
                const interrupted=new Promise(resolve=>{interrupt=()=>resolve(false);});
                callerSignal?.addEventListener('abort',interrupt,{once:true});
                if(timedOut||callerSignal?.aborted)interrupt();
                try{return await Promise.race([response.body.cancel(),interrupted])!==false;}
                catch{return true;} // The body may already be locked or errored after abort.
            },
            close(){
                clearTimeout(timer);
                runSignal.removeEventListener('abort',abort);
                if(interrupt)callerSignal?.removeEventListener('abort',interrupt);
            }
        };
    }
    // Manual mode never follows a redirect. Browsers expose an opaque
    // response, while other Fetch implementations may return the 3xx status.
    // Treat either as an access stop before optional reads or network retries.
    function checkGameDestination(response,expected){
        if(response.type==='opaqueredirect'||response.redirected||response.status>=300&&response.status<400||
            response.url&&response.url!==expected){
            throw Object.assign(new Error('Unexpected game redirect. Check for login or verification.'),{code:'ACCESS_DENIED'});
        }
    }
    function partialRankingResponse(response) {
        return response.status===206 || response.headers?.get?.('content-range')!=null;
    }
    function requestsPaused(response) {
        return response.status===429 || response.headers?.get?.('Retry-After')!=null;
    }
    // An optional score may be missing, but access failures and server
    // pauses must end the collection before the next request or save.
    function stopsCollection(error) {
        return error.code==='RATE_LIMITED'||error.code==='ACCESS_DENIED'||error.code==='COLLECTION_LOCK_LOST';
    }
    function responseFailure(response,label) {
        const error=new Error(`${label} request failed (${response.status}).`);
        error.httpStatus=response.status;
        if(requestsPaused(response)){
            error.code='RATE_LIMITED';
            error.message=`${label} request paused by server (HTTP ${response.status}).`;
        }else if(response.status===401||response.status===403)error.code='ACCESS_DENIED';
        if([429,502,503,504].includes(response.status))error.transientResponse=response;
        return error;
    }
    // Source: src/shared/ranking-gaps.js
    // Dense ties can hide a later missing row from absolute position checks.
    // Competition ranks may jump by the size of the preceding tied group.
    // Look back across the boundary only as far as a jump needs to explain.
    function unexplainedRankJump(rows,priorRows=[]){
        for(const [i,row] of rows.entries()){
            const rank=row.sourceRank;
            if(rank==null)continue;
            const previous=i?rows[i-1]:priorRows.at(-1);
            if(!previous){
                if(rank>1)return true;
                continue;
            }
            if(previous.sourceRank==null||rank<=previous.sourceRank+1)continue;
            const jump=rank-previous.sourceRank;
            // A competition jump must match the entire tie. Inspect one
            // extra row to catch smaller jumps such as 31,31,31,33.
            for(let back=2;back<=jump+1;back++){
                const tied=back<=i?rows[i-back]:priorRows.at(i-back);
                if(tied&&tied.sourceRank==null)break; // Unknown positions cannot disprove a tie.
                const sameRank=tied?.sourceRank===previous.sourceRank;
                if(sameRank!==(back<=jump))return true;
            }
        }
        return false;
    }

    function followsMissingRank({type,pageSize,gaps},offset,previous){
        return previous?.sourceRank===offset-1&&gaps.some(gap=>
            gap.type===type&&gap.offset===offset-pageSize&&gap.missing===1&&gap.rank===offset);
    }

    // Matching short readings can support a partial preview only. A hole at
    // the end of the preceding page leaves the last observed rank one short.
    function stableRankingGap(state,offset,original,fresh,nextOffset,previous,following,sameRecord){
        const {type,pageSize}=state;
        if(!previous||following?.sourceRank!==nextOffset+1||original.rows.length!==pageSize-1||
            fresh.rows.length!==original.rows.length||!original.rows.every((row,i)=>sameRecord(row,fresh.rows[i])))return null;

        const adjacent=followsMissingRank(state,offset,previous);
        if(previous.sourceRank!==offset&&!adjacent)return null;

        // Count from this page's native offset, excluding the previous hole.
        // The successor exposes a missing final position on this page.
        const rows=[...original.rows,following];
        if(rows.some((row,i)=>row.score>(i?rows[i-1]:previous).score))return null;
        const ordinal=rows.every((row,i)=>(row.sourceRank===offset+i+1||row.sourceRank===offset+i+2)&&
            (!i||row.sourceRank>rows[i-1].sourceRank));
        if(adjacent&&!ordinal)return null;
        const rank=ordinal?offset+1+rows.findIndex((row,i)=>row.sourceRank!==offset+i+1):null;
        return {type,offset,missing:1,rank};
    }

    // A single short reading never proves which score is missing. Require
    // unambiguous native positions on both sides before omitting the whole page.
    function canSkipShortPage(state,offset,original,nextOffset,previous,successor){
        const {pageSize,players,omitted}=state;
        if(previous?.sourceRank!==offset&&!followsMissingRank(state,offset,previous))return false;
        if(nextOffset!==offset+pageSize||
            !original.rows.length||original.rows.length!==pageSize-1||
            !successor.rows.length||successor.rows.length>pageSize)return false;
        const seen=new Set();
        for(const page of [original,successor]){
            for(const [i,row] of page.rows.entries()){
                const position=(page===original?offset:nextOffset)+i+1;
                if(row.sourceRank!==position&&!(page===original&&row.sourceRank===position+1))return false;
                if(row.sourceRank<=previous.sourceRank||row.score>=previous.score||
                    players.has(row.id)||omitted?.has(row.id)||seen.has(row.id))return false;
                seen.add(row.id);
                previous=row;
            }
        }
        return true;
    }
    // Source: src/shared/ranking-movement.js
    // An ordinal page can start below its native offset after a dense tie.
    // Let only the exact displaced record reach the usual movement recheck.
    function denseBoundaryOverlap(rows,current,offset,pageSize){
        if(rows.length!==offset||offset<2*pageSize||current.actualOffset>=offset)return false;
        const last=rows.at(-1),first=current.rows[0];
        if(first.id!==last.id||first.sourceRank!==last.sourceRank+1||
            first.score!==last.score||first.date!==last.date)return false;

        // Verify the rank lag against observed ties before the disputed pair.
        // Never infer an offset from an unknown rank or a tie within the pair.
        let rank=0,score=Infinity;
        for(const [i,row] of rows.entries()){
            if(row.score>score)return false;
            if(row.score<score)rank++;
            else if(i>=offset-pageSize)return false;
            if(row.sourceRank!==rank)return false;
            score=row.score;
        }
        return true;
    }

    // The last player on the old page also opens the next page. Only accept
    // a reread that explains the overlap with a single local insertion.
    function verifiedBoundaryShift(before,replacement,current,offset,pageSize,preceding,confirmedEnd){
        const start=offset-pageSize;
        // A short page may retain Next even after its empty successor has confirmed the end.
        if(pageSize<2||start<0||before.rows.length!==pageSize||replacement.rows.length!==pageSize||
            !before.next||replacement.next!==before.next||!current.rows.length||current.rows.length>pageSize||
            current.rows.length<pageSize&&current.next&&confirmedEnd!==true)return false;

        // An interior page must retain its first player. A change there could
        // mean that the movement started on a page we did not reread.
        // The native offset counts players, while a verified dense prefix
        // counts distinct scores. The pair itself must remain strictly ordered.
        const rankStart=start?preceding?.sourceRank:0;
        if(start>0&&(!(rankStart>0&&rankStart<=start)||before.rows[0].id!==replacement.rows[0].id))return false;
        const recovered=replacement.rows.concat(current.rows);
        const ordered=rows=>rows.every((row,i)=>row.sourceRank===rankStart+i+1&&
            row.score<(i?rows[i-1].score:preceding?.score??Infinity));
        if(!ordered(before.rows)||!ordered(recovered)||new Set(recovered.map(row=>row.id)).size!==recovered.length)return false;

        // Skip exactly one new ID. The final comparison checks the displaced
        // player against the first row of the next page, including its score.
        const inserted=replacement.rows.findIndex((row,i)=>row.id!==before.rows[i].id);
        if(inserted<0)return false;
        return before.rows.every((row,i)=>{
            const fresh=recovered[i<inserted?i:i+1];
            return row.id===fresh.id&&row.score===fresh.score&&row.date===fresh.date;
        });
    }

    // A best score can rise between page reads without moving any player.
    // The preceding page must still describe the same positions and IDs.
    function verifiedScoreBoundary(before,fresh,current,previous){
        if(!before.next||before.next!==fresh.next||before.rows.length!==fresh.rows.length)return false;
        for(const [i,row] of fresh.rows.entries()){
            const prior=before.rows[i];
            if(row.id!==prior.id||row.sourceRank!==prior.sourceRank||row.score<prior.score)return false;
        }
        for(const page of [fresh,current]){
            for(const row of page.rows){
                if(row.sourceRank==null||previous&&(row.score>previous.score||
                    row.sourceRank===previous.sourceRank&&row.score!==previous.score))return false;
                previous=row;
            }
        }
        return true;
    }
    // Source: src/shared/ranking.js
    async function loadRankings(options) {
        const {url, fetch: fetchPage, parseHTML, signal, onProgress = () => {}, onPreview, onFirstPage, includeVillages = true, concurrency = EDITION.maximumConcurrency, delay: requestedDelay = EDITION.minimumDelay, clock = () => performance.now(), wait = pause} = options;
        const delay=editionDelay(requestedDelay),allowPartial=options.allowPartial===true;
        const incompleteRanking=message=>Object.assign(new Error(message),{code:'INCOMPLETE_RANKING'});
        if(!Number.isInteger(concurrency) || concurrency<1) throw new Error('Invalid ranking concurrency.');
        const controller=new AbortController(),runSignal=controller.signal;
        let failure=null,localStop=null;
        const stop=error=>{
            // A simultaneous access denial or server pause takes priority over an integrity warning.
            if(!failure||failure.code==='INCOMPLETE_RANKING'&&stopsCollection(error))failure=error;
            controller.abort();
        };
        const cancel=()=>stop(new Error('Loading cancelled.'));
        if(signal) signal.addEventListener('abort',cancel,{once:true});
        if(signal?.aborted) cancel();
        let requests=0, overallPages=0, lastStartedAt=null, lastPreviewAt=null, lastPreviewPages=0,cooldownUntil=0;
        const markStart=()=>{lastStartedAt=clock();};
        // Counts flag short endings. Player IDs catch gaps even at equal counts.
        const states=TYPES.filter(type=>includeVillages||type!=='loot_vil').map(type=>{
            const field=RECORD_FIELDS[type];
            const previous=type==='loot_vil'?options.previousRows:options.previousResources??options.previousRows;
            const previousCount=previous
                ?previous.reduce((n,row)=>n+(row[field]>0?1:0),0)
                :options.previousCounts?.[type]??0;
            return {type,field,previous,previousCount,players:new Set(),total:null,pageSize:null,
                rechecked:new Set(),gaps:[],previewRows:new Map(),done:false,pages:0};
        });
        // One verification per enabled ranking, shared across the collection.
        // Reserve it before yielding to another category. A page is never
        // verified twice, even if a second, different inconsistency appears.
        let remainingChecks=states.length;
        function partialStop(state,offset,message,reason='incomplete'){
            const error=incompleteRanking(message);
            error.unverified={type:state.type,offset,missing:null,rank:null,reason,detail:message.slice(0,256)};
            return error;
        }
        function unconfirmedPage(state,offset,message){
            // A second damaged page must not discard the verified prefix.
            // Neither version of this page, nor its lookahead, is staged yet.
            return state.rechecked.size>1||state.gaps.length
                ?partialStop(state,offset,message):incompleteRanking(message);
        }
        function recheck(state,offset,options={}){
            if(!remainingChecks||state.rechecked.has(offset)){
                const detail=state.rechecked.has(offset)?'This page was already rechecked.':'The shared page recheck limit was reached.';
                throw partialStop(state,offset,detail+' No further verification available [category='+state.type+'; offset='+offset+'].','budget');
            }
            remainingChecks--;
            state.rechecked.add(offset);
            return request(state,offset,{...options,recheck:true});
        }
        const overallTotal=()=>states.every(state=>state.total !== null) ? states.reduce((sum,state)=>sum+state.total,0) : null;
        const emit=(state,players)=>onProgress({
            phase:'load',type:state.type,pages:state.pages,totalPages:state.total,overallPages,
            overallTotalPages:overallTotal(),players,requests,
            categoryProgress:states.map(item=>({type:item.type,pages:item.pages,total:item.total,done:item.done&&!item.gaps.length}))
        });
        // Completing a traversal with a known gap never proves that an absent score is zero.
        function previewSnapshot(){
            const sources=TYPES.map(type=>states.find(state=>state.type===type));
            const complete=state=>Boolean(state?.done&&!state.gaps.length);
            const rows=combine(...sources.map(state=>state?[...state.previewRows.values()]:[]));
            for(const row of rows) {
                const known=sources.map(state=>state?.previewRows.has(row.id)||complete(state)&&!state.missingPlayers?.has(row.id));
                row.pending={scavenge:!known[0],loot:!known[1],villages:!known[2],total:!known[0] || !known[1]};
                // The total stays a lower bound. Keep missing individual readings explicitly unknown.
                if(row.pending.scavenge)row.scavenge=null;
                if(row.pending.loot)row.loot=null;
                if(includeVillages&&row.pending.villages)row.villages=null;
            }
            const completedSources=Object.fromEntries(TYPES.map((type,i)=>[type,complete(sources[i])&&!sources[i].missingPlayers]));
            return {rows,complete:false,includeVillages,completedSources,loadedPages:overallPages,totalPages:overallTotal()};
        }
        function emitPreview(force=false) {
            if(typeof onPreview !== 'function' || states.every(state=>state.done)) return;
            aborted(runSignal);
            const now=clock();
            if(!force && (overallPages-lastPreviewPages<10 || lastPreviewAt !== null && now-lastPreviewAt<1000)) return;
            lastPreviewAt=now;lastPreviewPages=overallPages;
            onPreview(previewSnapshot());
        }
        const pageURL=(type,offset)=>gameURL(url,{screen:'ranking',mode:'in_a_day',type,offset});
        // Independent categories share the start gate and response/body slots.
        const limit=Math.min(concurrency,EDITION.maximumConcurrency),startQueue=[];let starting=false,activeRequests=0,pairStart=null;
        function scheduleStart(ticket,start) {
            return new Promise((resolve,reject)=>{startQueue.push({ticket,start,resolve,reject});pump();});
        }
        function pump() {
            if(runSignal.aborted){for(const entry of startQueue.splice(0))entry.reject(failure || new Error('Loading cancelled.'));return;}
            if(starting || activeRequests>=limit || !startQueue.length) return;
            starting=true;
            let entry=startQueue.shift();
            async function invoke() {
                aborted(runSignal);
                while(true) {
                    const remaining=Math.max(lastStartedAt===null?0:delay-(clock()-lastStartedAt),cooldownUntil-clock(),(entry.ticket.notBefore||0)-clock());
                    if(remaining<=0) break;
                    await wait(remaining,runSignal);
                    aborted(runSignal);
                }
                aborted(runSignal);
                // Choose at the end of the mandatory wait. If a neighbour
                // is already ready, let it follow immediately, then return to
                // FIFO. Never wait for a slower category or bypass a backoff.
                const neighbour=ticket=>pairStart&&ticket.state===pairStart.state&&
                    ticket.offset===pairStart.offset+ticket.state.pageSize&&!ticket.recheck&&!ticket.notBefore;
                if(pairStart&&!neighbour(entry.ticket)&&entry.ticket.offset>0&&!entry.ticket.notBefore){
                    const index=startQueue.findIndex(candidate=>neighbour(candidate.ticket));
                    if(index>=0){
                        const [preferred]=startQueue.splice(index,1);
                        startQueue.unshift(entry);
                        entry=preferred;
                    }
                }
                const ticket=entry.ticket;
                pairStart=neighbour(ticket)||ticket.recheck||ticket.notBefore||!ticket.offset?null:ticket;
                entry.start();
            }
            invoke().then(()=>entry.resolve(),error=>{stop(error);entry.reject(error);}).finally(()=>{starting=false;pump();});
        }
        runSignal.addEventListener('abort',pump,{once:true});
        async function phase(work) {
            let index=0;
            const worker=async()=>{
                while(index<states.length) {
                    const state=states[index++];
                    if(state.stopped)continue;
                    try {aborted(runSignal);await work(state);}
                    catch(error) {
                        // Only an explicit category-local integrity stop may
                        // leave other rankings running. Transport and access
                        // errors, cancellation and unexpected errors still win.
                        // A pending shared backoff belongs to Quick now. Aborting
                        // the ranking queue carries the remaining delay below.
                        if(allowPartial&&!runSignal.aborted&&cooldownUntil<=clock()&&
                            error?.code==='INCOMPLETE_RANKING'&&error.unverified?.type===state.type){
                            if(!state.pages)state.previewRows.clear();
                            state.stopped=true;
                            state.gaps.push(error.unverified);
                            localStop??=error;
                            continue;
                        }
                        stop(error);throw error;
                    }
                }
            };
            await Promise.allSettled(Array.from({length:Math.min(limit,states.length)},()=>worker()));
            if(failure) throw failure;
        }
        // A worker waits for the current page before requesting its native
        // successor. Only transport retries and the bounded recheck repeat reads.
        async function request(state,offset,{recheck:verification=false,original=null,movement=false}={}) {
            aborted(runSignal);
            const ticket={recheck:verification,state,offset};
            const next=pageURL(state.type,offset);
            let html;
            for(let attempt=0;;attempt++) {
            let request,responsePromise,response,slot=false,retry=null;
            try {
                await scheduleStart(ticket,()=>{
                    activeRequests++;slot=true;
                    request=rankingAttempt(runSignal,signal);
                    markStart();requests++;
                    try{responsePromise=Promise.resolve(fetchPage(next,{credentials:'same-origin',signal:request.signal,redirect:'manual'},markStart));}catch(error){responsePromise=Promise.reject(error);}
                    responsePromise.catch(()=>{});
                });
                response=await responsePromise;
                checkGameDestination(response,next);
                if(!response.ok) throw responseFailure(response,'Ranking');
                if(partialRankingResponse(response)){
                    const error=new Error(`Incomplete ranking response [category=${state.type}; requested offset=${offset}].`);
                    error.code='PARTIAL_RANKING';error.httpStatus=response.status;
                    throw error;
                }
                html=await response.text();
            } catch(error) {
                // A new server pause after a category stopped takes priority.
                retry=(runSignal.aborted||ticket.recheck||localStop&&stopsCollection(error))
                    ?null:recoveryDelay(error,attempt,request?.timedOut);
                if(retry===null)stop(error);
                else {
                    ticket.notBefore=clock()+retry;
                    if(error.transientResponse?.status===429||error.transientResponse?.headers?.get?.('Retry-After'))cooldownUntil=Math.max(cooldownUntil,ticket.notBefore);
                }
                if(request&&!await request.cancelBody(response))stop(error);
                if(runSignal.aborted)throw error;
            }
            finally {
                request?.close();
                if(slot){activeRequests--;pump();}
            }
            if(retry===null)break;
            }
            aborted(runSignal);
            let parsed,document;
            try {
                document=parseHTML(html);
                parsed=parsePage(document,next,state.type,false,state.pageSize,true);
                if(document.contentType==='text/html'&&!closedRankingTables(html,!parsed.empty)){
                    const error=new Error('Incomplete ranking response [category='+state.type+'; requested offset='+offset+'].');
                    error.code='PARTIAL_RANKING';
                    throw error;
                }
            }
            catch(error) {
                if(error.code==='UNSUPPORTED_RANKING_LAYOUT')error.message+=' [category='+state.type+'; phase=ranking-page; requested offset='+offset+']';
                // A verified table with a broken Next link can still use the saved roster.
                if(allowPartial&&error.code==='UNSUPPORTED_RANKING_PAGINATION'&&closedRankingTables(html,true)){
                    throw incompleteRanking(error.message);
                }
                throw error;
            }
            if(offset===0&&!movement){
                // An entire populated category disappearing has no adjacent
                // offset to trust. Verify the opening page before using it.
                if(parsed.empty&&state.previousCount>0){
                    if(verification)throw incompleteRanking('Incomplete ranking [category='+state.type+'; first page still empty on recheck].');
                    return recheck(state,0);
                }
                if(original?.empty){
                    // On a first load the only evidence for the page size is its
                    // Next link. Confirm it before handing the page to Today.
                    if(!confirmedReplacement(original,parsed)||
                        !parsed.empty&&(parsed.rows.length!==state.pageSize||!verifiedPositions(parsed.rows,0))){
                        throw incompleteRanking(shortPageMessage(state,0,0,state.pageSize)+'First page could not be confirmed.');
                    }
                    if(parsed.empty){
                        // Two empty replies may be a genuine empty category.
                        // Verify its boundary once, before publishing a preview.
                        await checkBoundary(state,0,parsed,state.players);
                        parsed={...parsed,followingOffset:null};
                    }
                }else if(original){
                    // A single page has no Next offset to establish its size. A
                    // suspected missing last row can return, or stay absent.
                    const appended=!original.next&&original.rows.length===state.pageSize&&parsed.rows.length===state.pageSize+1;
                    if((parsed.rows.length!==state.pageSize&&!appended)||!confirmedReplacement(original,parsed,!original.next)){
                        throw partialStop(state,0,shortPageMessage(state,0,original.rows.length,state.pageSize)+'First page could not be confirmed.');
                    }
                    if(appended)state.pageSize++;
                }else{
                    state.pageSize=parsed.next?Number(new URL(parsed.next).searchParams.get('offset')):parsed.followingOffset??parsed.rows.length;
                    // Without Next, the last rank can still prove a one-row gap.
                    // Verify the same IDs and positions before preview or Today.
                    if(!parsed.next&&parsed.rows.at(-1)?.sourceRank===parsed.rows.length+1)state.pageSize++;
                    const needsRecheck=parsed.empty?parsed.followingOffset!=null:
                        parsed.rows.length<state.pageSize||!verification&&!parsed.next&&
                            (unexplainedRankJump(parsed.rows)||possibleMissingAtEnd(state,parsed.rows));
                    if(needsRecheck){
                        if(verification)throw incompleteRanking('Incomplete ranking [category='+state.type+'; short first page on recheck].');
                        return recheck(state,0,{original:parsed});
                    }
                }
                // A dense tie can hide a hole even in a single-page ranking.
                // Keep a disputed recheck out of the first preview and Today.
                if(!parsed.next&&unexplainedRankJump(parsed.rows)){
                    throw partialStop(state,0,'Ranking position gap on the first page after verification.');
                }
                if((!parsed.ordinal||parsed.actualOffset===0)&&typeof onFirstPage==='function'){
                    try{onFirstPage({type:state.type,document});}
                    catch(_){ /* Optional personal statistics cannot invalidate the ranking. */ }
                }
            }
            return parsed;
        }
        // A newcomer can hide an omission without a rank or count gap.
        // Previous scores justify one read, never a replacement value.
        function possibleMissingAtEnd(state,rows,preceding,{tailOnly=false}={}){
            // Let repairMovement account for a boundary overlap before
            // deciding whether a missing player still needs verification.
            // An earlier repair does not verify this offset. Let recheck()
            // enforce the shared cap so an exhausted budget cannot hide a gap.
            // Once a gap is confirmed, all absent scores in this ranking are
            // already unknown. Keep its verified tail in the partial view.
            if(state.gaps.length||!state.previous?.length||rows.some(row=>row.sourceRank===null||state.players.has(row.id)))return false;
            // A linked final page can be empty when its sole player is missing.
            // In that case the preceding full page supplies the last known score.
            const last=rows.at(-1)??preceding;
            if(last?.sourceRank==null)return false;
            // A missing member of a dense tie also leaves the ranks below
            // it unchanged. Only count observed pairs sharing rank and score.
            const here=new Set(),ties=new Set();
            for(const [i,row] of rows.entries()){
                here.add(row.id);
                const prior=rows[i-1]??preceding;
                if(!tailOnly&&prior?.sourceRank===row.sourceRank&&prior.score===row.score)ties.add(row.score);
            }
            return state.previous.some(prior=>prior[state.field]>0&&
                (prior[state.field]<=last.score||ties.has(prior[state.field]))&&
                !state.players.has(prior.id)&&!here.has(prior.id));
        }
        function confirmedReplacement(original,fresh,requirePositions=false){
            const ranks=new Map(fresh.rows.map(row=>[row.id,row.sourceRank]));
            // Empty tables retain only the offset of a mechanical Next link.
            const following=page=>page.next?Number(new URL(page.next).searchParams.get('offset')):page.followingOffset??null;
            if(following(fresh)!==following(original)||ranks.size!==fresh.rows.length)return false;
            // A reread cannot introduce different scores for the same numbered rank.
            if(requirePositions&&fresh.rows.some((row,i)=>i>0&&row.sourceRank!==null&&
                row.sourceRank===fresh.rows[i-1].sourceRank&&row.score!==fresh.rows[i-1].score))return false;
            return original.rows.every(row=>{
                if(requirePositions&&(row.sourceRank===null||ranks.get(row.id)!==row.sourceRank))return false;
                return ranks.delete(row.id);
            });
        }
        function shortPageMessage(state,offset,count,nextOffset){
            return 'Incomplete source page [category='+state.type+'; offset='+offset+'; rows='+count+'/'+state.pageSize+'; next offset='+nextOffset+']. ';
        }
        // Empty pages have no original IDs to compare. Require numbered
        // positions and descending scores, allowing competition and dense ties.
        function verifiedPositions(rows,offset,previous){
            for(const [i,row] of rows.entries()){
                const tied=previous&&row.score===previous.score&&row.sourceRank===previous.sourceRank;
                const dense=previous?.sourceRank!=null&&row.sourceRank===previous.sourceRank+1;
                if(row.sourceRank===null||previous&&row.score>previous.score||
                    !(row.sourceRank===offset+i+1||tied||dense))return false;
                previous=row;
            }
            return true;
        }
        async function recheckLinkedEmpty(state,offset,original,previous){
            const incomplete=reason=>unconfirmedPage(state,offset,shortPageMessage(state,offset,0,original.followingOffset)+reason);
            if(state.pages+1>=MAX_PAGES_PER_CATEGORY)throw incomplete('Excessive ranking pages.');
            const fresh=await recheck(state,offset);
            const short=fresh.rows.length<state.pageSize;
            if(fresh.rows.length>state.pageSize||!confirmedReplacement(original,fresh)){
                throw incomplete('The recheck could not confirm the same navigation and page size');
            }
            if(short&&state.previousCount>original.followingOffset){
                throw incomplete('The recheck did not restore the full middle page');
            }
            if(!verifiedPositions(fresh.rows,offset,previous)||fresh.rows.some(row=>state.players.has(row.id))){
                throw incomplete('The recheck could not confirm the positions and score order');
            }
            // A short replacement may be a genuine ending with a mechanical
            // Next link. Check that boundary once without appending later rows.
            return short?{...fresh,next:null,followingOffset:original.followingOffset}:fresh;
        }
        async function recheckEnd(state,offset,original){
            const incomplete=reason=>unconfirmedPage(state,offset,'Incomplete final page [category='+state.type+'; offset='+offset+']. '+reason);
            const fresh=await recheck(state,offset);
            if(fresh.rows.length>state.pageSize||!confirmedReplacement(original,fresh,true)){
                throw incomplete('The recheck could not confirm the same players, positions and navigation');
            }
            return fresh;
        }
        async function recheckBlankEnd(state,offset,blank,preceding){
            const fresh=await recheckEnd(state,offset,blank);
            if(!verifiedPositions(fresh.rows,offset,preceding.at(-1))||
                fresh.rows.some(row=>state.players.has(row.id)||preceding.some(prior=>prior.id===row.id))){
                throw partialStop(state,offset,'The final page could not be confirmed after a short page.');
            }
            return fresh;
        }
        async function checkBoundary(state,offset,parsed,players){
            const following=offset+state.pageSize;
            if(state.pages+1>=MAX_PAGES_PER_CATEGORY||parsed.followingOffset!=null&&parsed.followingOffset!==following){
                throw incompleteRanking('Incomplete ranking at an unexpected boundary.');
            }
            const boundary=await request(state,following);
            // Without a native first Next link a repeat cannot prove the page size.
            if(!state.pages&&!boundary.empty||boundary.rows.some(row=>!players.has(row.id)&&!parsed.rows.some(known=>known.id===row.id))){
                throw incompleteRanking('Incomplete ranking [category='+state.type+'; end offset='+offset+'; later records at offset='+following+'].');
            }
            return boundary.empty&&boundary.followingOffset==null;
        }
        // A shorter tail can be real even when the previous ranking was longer.
        // After a confirmed gap we can keep individual readings, never prove
        // the end or infer zeros. Stage only a fully numbered, ordered page.
        function retainVerifiedTail(state,offset,page,rows){
            const previous=rows.at(-1);
            if(!allowPartial||remainingChecks||state.rechecked.has(offset)||
                !state.gaps.some(gap=>gap.missing===1)||!page.ordinal||page.actualOffset!==offset||
                !previous||!page.rows.length||page.rows.length>=state.pageSize||
                previous.sourceRank!==offset&&!followsMissingRank(state,offset,previous))return;
            const scores=new Map();
            let last=previous.score;
            for(const row of page.rows){
                if(row.score>last||scores.has(row.id)||state.players.has(row.id)||state.omitted?.has(row.id))return;
                scores.set(row.id,row.score);
                last=row.score;
            }
            if(state.previous?.some(prior=>scores.has(prior.id)&&scores.get(prior.id)<prior[state.field]))return;
            appendPage(state,rows,page);
            state.pages++;overallPages++;
            emit(state,rows.length);
            throw partialStop(state,offset,'Recheck limit reached. Observed records retained, end of ranking unconfirmed.','budget');
        }
        async function recheckShortPage(state,offset,original,nextOffset,prefix,suspectEnd) {
            const previous=prefix.at(-1);
            // A short final page may still have a mechanical Next link. Consume its
            // successor once and keep it only for the next traversal step.
            let successor=await request(state,nextOffset);
            if(suspectEnd&&successor.empty&&successor.followingOffset==null){
                retainVerifiedTail(state,offset,original,prefix);
            }
            // A blank successor can hide records even without its own Next.
            // Verify a previously occupied offset before treating it as the end.
            if(successor.empty&&!original.rows.some(row=>state.players.has(row.id))){
                if(successor.followingOffset!=null){
                    if(successor.followingOffset!==nextOffset+state.pageSize||state.pages+2>=MAX_PAGES_PER_CATEGORY){
                        throw incompleteRanking('Incomplete ranking at an unexpected boundary.');
                    }
                    successor=await recheckLinkedEmpty(state,nextOffset,successor,original.rows.at(-1));
                }else if(state.previousCount>nextOffset){
                    successor=await recheckBlankEnd(state,nextOffset,successor,original.rows);
                }
            }
            if(successor.empty&&state.previousCount>nextOffset){
                throw partialStop(state,nextOffset,'A previously populated page is still empty after a short page.');
            }
            if(successor.empty){
                const end=suspectEnd?await recheckEnd(state,offset,original):original;
                // A newcomer can fill the repaired page and displace the last
                // player onto a previously unused offset. Reconsider the blank
                // against the corrected IDs before accepting that boundary.
                if(end.rows.length===state.pageSize&&!state.rechecked.has(nextOffset)&&
                    possibleMissingAtEnd(state,end.rows,previous,{tailOnly:true})){
                    successor=await recheckBlankEnd(state,nextOffset,successor,end.rows);
                }
                state.successor=successor;
                return end;
            }
            state.successor=successor;
            const problem=reason=>shortPageMessage(state,offset,original.rows.length,nextOffset)+reason;
            if(allowPartial&&!remainingChecks&&!state.rechecked.has(offset)){
                if(!canSkipShortPage(state,offset,original,nextOffset,previous,successor)){
                    throw partialStop(state,offset,shortPageMessage(state,offset,original.rows.length,nextOffset)+
                        'Recheck limit reached. Could not verify the page boundaries.','budget');
                }
                // Follow only the already-loaded native successor. Remember
                // discarded IDs for duplicate checks, never for score lookup.
                for(const row of original.rows)(state.omitted??=new Set()).add(row.id);
                state.gaps.push({type:state.type,offset,missing:null,rank:null,reason:'budget',skipped:true});
                return {...original,rows:[],ordinal:false,actualOffset:null};
            }
            // Spend at most one extra attempt on this page. Do not append
            // either version to the result until the whole page is accounted for.
            const fresh=await recheck(state,offset);
            // Neither reading nor the lookahead is staged. A disagreement
            // here can stop this category without discarding the other scores.
            const incomplete=reason=>partialStop(state,offset,problem(reason));
            if(fresh.next!==original.next)throw incomplete('The next page changed on recheck');
            if(fresh.rows.length===state.pageSize){
                // The successor predates this replacement. A new entrant can
                // displace a player onto it without duplicating any observed ID.
                if(!confirmedReplacement(original,fresh,true))throw incomplete('The recheck could not confirm the same players and positions');
                return fresh;
            }
            const following=successor.rows[0];
            const sameRecord=(a,b)=>a.id===b.id&&a.sourceRank===b.sourceRank&&a.score===b.score&&a.date===b.date&&
                a.name===b.name&&a.tribe?.id===b.tribe?.id&&a.tribe?.name===b.tribe?.name;
            const gap=allowPartial&&stableRankingGap(state,offset,original,fresh,nextOffset,previous,following,sameRecord);
            if(gap){
                state.gaps.push(gap);
                return original;
            }
            // Only a partial view can use a confirmed gap as its left neighbour.
            if(previous?.sourceRank!==offset||following.sourceRank!==nextOffset+1)throw incomplete('Neighbouring positions could not be verified');

            // Two different short pages can prove a complete page only when they overlap,
            // agree on every shared record and fill the exact rank interval between neighbours.
            const byRank=new Map(),ids=new Set();
            let overlap=false;
            for(const page of [original,fresh]){
                let last=offset;
                for(const row of page.rows){
                    const rank=row.sourceRank;
                    if(!(rank>last&&rank<=nextOffset))throw incomplete('Positions are missing, tied or out of order');
                    last=rank;
                    const prior=byRank.get(rank);
                    if(prior){
                        if(!sameRecord(prior,row))throw incomplete('The two readings disagree');
                        overlap=true;
                    }else{
                        if(ids.has(row.id))throw incomplete('A player changed position');
                        byRank.set(rank,row);ids.add(row.id);
                    }
                }
            }
            if(!overlap||byRank.size!==state.pageSize)throw incomplete('The two readings did not confirm every position');
            const rows=[...byRank.values()].sort((a,b)=>a.sourceRank-b.sourceRank);
            const ordered=[previous,...rows,following];
            if(ordered.some((row,i)=>i>0&&row.score>=ordered[i-1].score))throw incomplete('Scores are tied or out of order');
            return {...original,rows,ordinal:true,actualOffset:offset};
        }
        async function repairScoreBoundary(state,offset,rows,before,current){
            const start=offset-state.pageSize;
            const conflict=()=>partialStop(state,offset,'Scores are out of order across offsets '+start+' and '+offset+'.');
            // Neither side of the inversion can be exposed until verified.
            // Reuse the same allowance and skip Today when rereading offset 0.
            for(const row of before.rows)state.previewRows.delete(row.id);
            if(before.rows.length!==state.pageSize||start<0)throw conflict();
            const fresh=await recheck(state,start,{movement:true});
            const prefix=rows.length-before.rows.length;
            if(!verifiedScoreBoundary(before,fresh,current,rows[prefix-1]))throw conflict();
            rows.length=prefix;
            appendPage(state,rows,fresh);
        }
        async function repairMovement(state,offset,rows,before,current){
            const start=offset-state.pageSize;
            const overlap=before&&current.rows[0]?.id===before.rows.at(-1)?.id;
            const conflict=()=>partialStop(state,offset,'Repeated player across ranking pages; reload once the rankings settle.','movement');
            // Keep the disputed boundary out of previews while rereading.
            // A non-local duplicate has no trustworthy starting boundary.
            const confirmedEnd=state.successor?.empty===true&&state.successor.followingOffset==null;
            const local=overlap&&state.pageSize>=2&&before.rows.length===state.pageSize&&
                !state.gaps.length&&(!state.successor||confirmedEnd)&&!current.rows.slice(1).some(row=>state.players.has(row.id));
            if(!local){
                state.previewRows.clear();
                throw conflict();
            }
            for(const row of before.rows)state.previewRows.delete(row.id);
            const replacement=await recheck(state,start,{movement:true});
            if(!verifiedBoundaryShift(before,replacement,current,offset,state.pageSize,rows[start-1],confirmedEnd))throw conflict();
            // The one insertion must not duplicate a player further up the ranking.
            const priorIds=new Set(before.rows.map(row=>row.id));
            if(replacement.rows.some(row=>state.players.has(row.id)&&!priorIds.has(row.id))){
                state.previewRows.clear();
                throw conflict();
            }
            for(const id of priorIds)state.players.delete(id);
            // An entrant can mask a missing final player. Check the corrected
            // pair against the untouched prefix before staging either page.
            if(current.rows.length<state.pageSize&&!state.rechecked.has(offset)&&
                possibleMissingAtEnd(state,replacement.rows.concat(current.rows),rows[start-1])){
                const fresh=await recheckEnd(state,offset,current);
                if(!verifiedBoundaryShift(before,replacement,fresh,offset,state.pageSize,rows[start-1],confirmedEnd)||
                    fresh.rows.some(row=>state.players.has(row.id))||
                    current.rows.some((row,i)=>row.score!==fresh.rows[i].score||row.date!==fresh.rows[i].date))throw conflict();
                current=fresh;
            }
            rows.length=start;
            appendPage(state,rows,replacement);
            return current;
        }
        function appendPage(state,rows,page){
            for(const row of page.rows){
                state.players.add(row.id);
                rows.push(row);
                if(allowPartial||typeof onPreview==='function')state.previewRows.set(row.id,row);
            }
        }
        // A missing formerly positive score is unknown when the player still
        // appears elsewhere, even if a different category caused the stop.
        function checkCoverage(){
            const gaps=states.flatMap(state=>state.gaps);
            for(const state of states){
                if(!state.done||state.gaps.length)continue;
                for(const prior of state.previous||[]){
                    if(!(prior[state.field]>0)||state.players.has(prior.id))continue;
                    if(!states.some(other=>other.players.has(prior.id)))continue;
                    (state.missingPlayers??=new Set()).add(prior.id);
                }
                // A missing ID cannot identify a page. Keep this separate
                // from state.gaps so other verified absences stay zero.
                if(state.missingPlayers)gaps.push({type:state.type,offset:null,missing:null,rank:null,reason:'coverage'});
            }
            return gaps;
        }
        try {
            // A first-load preview uses the same first pages as traversal.
            if(typeof onPreview === 'function') {
                await phase(async state=>{
                    const first=state.successor=await request(state,0);
                    for(const row of first.rows) state.previewRows.set(row.id,row);
                });
                emitPreview(true);
            }
            const lists=new Map();
            await phase(async state=>{
                const rows=[],{players,previousCount}=state;
                let next=pageURL(state.type,0),lastRank=null,before=null;
                while(next){
                    aborted(runSignal);
                    const offset=Number(new URL(next).searchParams.get('offset'));
                    const emptySuccessor=state.successor?.empty;
                    let parsed=state.successor??await request(state,offset);
                    state.successor=null;
                    // A valid forward link can reveal a hole even on first load.
                    const linkedEmpty=parsed.empty&&parsed.followingOffset===offset+state.pageSize;
                    // Growth can hide a missing row from the count check. Ties
                    // may trail the row position but cannot legitimately exceed it.
                    const suspectEnd=offset>0&&!emptySuccessor&&!state.rechecked.has(offset)&&
                        (parsed.rows.length<state.pageSize&&(linkedEmpty||offset+parsed.rows.length<previousCount||
                         parsed.rows.some((row,i)=>row.sourceRank!==null&&row.sourceRank>offset+i+1)||
                         possibleMissingAtEnd(state,parsed.rows,rows.at(-1)))||
                         !state.gaps.length&&unexplainedRankJump(parsed.rows,rows));
                    let boundaryChecked=false;
                    if(parsed.next){
                        if(state.pages+1>=MAX_PAGES_PER_CATEGORY)throw new Error('Excessive ranking pages.');
                        const nextOffset=Number(new URL(parsed.next).searchParams.get('offset'));
                        if(parsed.rows.length<state.pageSize)parsed=await recheckShortPage(state,offset,parsed,nextOffset,rows,suspectEnd);
                    }else if(suspectEnd&&linkedEmpty){
                        parsed=await recheckLinkedEmpty(state,offset,parsed,rows.at(-1));
                    }else if(suspectEnd){
                        // For a possible end, check the boundary before rereading.
                        let clearBoundary=true;
                        if(parsed.followingOffset!=null||previousCount>offset+state.pageSize){
                            clearBoundary=await checkBoundary(state,offset,parsed,players);
                            boundaryChecked=true;
                        }
                        if(clearBoundary)retainVerifiedTail(state,offset,parsed,rows);
                        parsed=await recheckEnd(state,offset,parsed);
                    }
                    // The short-page path already accounts for known holes.
                    // A rank jump beyond a preceding tie is still evidence of
                    // missing records even when all ranks fit the row counts.
                    if(!state.gaps.length&&unexplainedRankJump(parsed.rows,rows)){
                        throw partialStop(state,offset,'Ranking position gap after checking neighbouring ranks.');
                    }
                    // A dense ranking can trail the row index after a tie, even on a page of distinct ranks.
                    const previousRank=rows.at(-1)?.sourceRank,firstRank=parsed.rows[0]?.sourceRank;
                    const followsTie=previousRank!=null && firstRank!=null && !players.has(parsed.rows[0].id) &&
                        (firstRank===previousRank || previousRank<rows.length && firstRank===previousRank+1);
                    const gap=state.gaps.find(item=>item.offset===offset);
                    if(parsed.ordinal&&parsed.actualOffset!==offset&&!followsTie&&!gap&&
                        (state.gaps.length||!denseBoundaryOverlap(rows,parsed,offset,state.pageSize))){
                        throw incompleteRanking(`Ranking returned a different page position [category=${state.type}; requested offset=${offset}; returned offset=${parsed.actualOffset}]; no complete ranking can be produced.`);
                    }
                    if(parsed.rows.some(row=>players.has(row.id)||state.omitted?.has(row.id))){
                        parsed=await repairMovement(state,offset,rows,before,parsed);
                        lastRank=rows.at(-1).sourceRank;
                    }else if(previousRank!=null&&firstRank!=null&&firstRank>=previousRank&&
                        parsed.rows[0].score>rows.at(-1).score){
                        await repairScoreBoundary(state,offset,rows,before,parsed);
                    }
                    // Stage the entire page before exposing any row. Use its native
                    // offset, since earlier pages may each have a verified hole.
                    const pageIds=new Set();
                    for(const [i,row] of parsed.rows.entries()){
                        if(pageIds.has(row.id))throw incompleteRanking('Repeated player in a ranking page.');
                        pageIds.add(row.id);
                        if(row.sourceRank!==null) {
                            const position=offset+i+1+(gap&&offset+i+1>=(gap.rank??offset+1)?1:0);
                            if(row.sourceRank<1 || row.sourceRank>position || lastRank!==null && row.sourceRank<lastRank) {
                                throw incompleteRanking(`Ranking position gap [category=${state.type}; offset=${offset}; row=${position}; rank=${row.sourceRank}].`);
                            }
                            lastRank=row.sourceRank;
                        }
                    }
                    appendPage(state,rows,parsed);
                    before=parsed;
                    next=parsed.next;
                    if(!next){
                        // A mechanical empty successor already verifies the end
                        // unless it offers Next or the prior list extended past it.
                        if(!boundaryChecked&&(parsed.followingOffset!=null||offset+parsed.rows.length<previousCount)){
                            await checkBoundary(state,offset,parsed,players);
                        }
                        state.done=true;
                    }
                    // An empty successor is a boundary, not a loaded record page.
                    if(!parsed.empty||!state.pages){state.pages++;overallPages++;}
                    if(state.done)state.total=state.pages;
                    emit(state,rows.length);
                    emitPreview(state.done);
                }
                lists.set(state.type,rows);
            });
            if(failure)throw failure;
            aborted(runSignal);
            if(localStop)throw localStop;
            const gaps=checkCoverage();
            if(gaps.length){
                const message=gaps.map(gap=>{
                    if(gap.reason==='coverage')return 'A previously listed '+CATEGORY_NAMES[gap.type]+' record is missing for a player still in the rankings. ';
                    if(gap.skipped)return 'Recheck limit reached. Unverified page omitted [category='+gap.type+'; offset='+gap.offset+']. ';
                    const state=states.find(item=>item.type===gap.type);
                    return shortPageMessage(state,gap.offset,state.pageSize-1,gap.offset+state.pageSize);
                }).join('');
                const error=incompleteRanking(message+'Missing records. Totals may be incomplete.');
                if(allowPartial){
                    const partial=previewSnapshot();
                    if(partial.rows.length)error.partial={...partial,gaps};
                }
                throw error;
            }
            return combine(...TYPES.map(type=>lists.get(type) || []));
        } catch(error) {
            stop(error);
            // Only explicit data conflicts can expose a verified prefix. A
            // cancellation, failed transfer or access stop never takes this path.
            if(allowPartial&&failure.unverified&&!signal?.aborted){
                // First-page previews can precede the per-page integrity checks.
                for(const state of states)if(!state.pages)state.previewRows.clear();
                const gaps=checkCoverage();
                if(!gaps.includes(failure.unverified))gaps.push(failure.unverified);
                const partial=previewSnapshot();
                if(partial.rows.length)failure.partial={...partial,gaps};
            }
            // Another category can fail integrity while a 429 retry is pending.
            // Carry only the unspent part of that shared backoff into Quick.
            if(failure.code==='INCOMPLETE_RANKING'&&cooldownUntil>0){
                failure.retryIn=Math.max(0,cooldownUntil-clock());
            }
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
        function partialPending(row,{includeVillages,completedSources}) {
            const {scavenge,loot,villages,total}=row.pending||{};
            if(![scavenge,loot,villages,total].every(value=>typeof value==='boolean') ||
                scavenge&&loot || total!==(scavenge||loot) || !includeVillages&&(!villages||row.villages!==0) ||
                TYPES.some(type=>completedSources[type]&&row.pending[RECORD_FIELDS[type]])){
                throw new Error('Invalid partial ranking flags.');
            }
            return {scavenge,loot,villages,total};
        }
        function normalizeRows(rows,base,partial) {
            if(!Array.isArray(rows) || rows.length>500000) throw new Error('Invalid ranking cache rows.');
            const ids=new Set();
            const result=Array.from(rows,row=>{
                if(!row || !validId(row.id) || !validText(row.name,256) || ids.has(row.id)) throw new Error('Invalid or duplicate ranking cache player.');
                ids.add(row.id);
                if(!partial && row.pending && Object.values(row.pending).some(Boolean)) throw new Error('Incomplete preview cannot be cached.');
                const pending=partial?partialPending(row,partial):null;
                for(const key of ['scavenge','loot','villages']){
                    const missing=pending?.[key]&&(key!=='villages'||partial.includeVillages);
                    if(missing?row[key]!==null:!validSnapshotScore(row[key]))throw new Error('Invalid ranking cache value.');
                }
                const total=(row.scavenge??0)+(row.loot??0);
                if(!Number.isSafeInteger(total) || row.total!==total) throw new Error('Invalid ranking cache total.');
                for(const key of ['scavengeDate','lootDate','villagesDate']) if(!validText(row[key],128)) throw new Error('Invalid ranking cache record date.');
                if(row.classes !== undefined && (!Array.isArray(row.classes) || row.classes.length>16 || row.classes.some(name=>typeof name!=='string'))) throw new Error('Invalid ranking cache classes.');
                const classes=[...new Set((row.classes||[]).filter(name=>cosmetic.test(name)))];
                let tribe=null;
                if(row.tribe != null) {
                    if(!validId(row.tribe.id) || !validText(row.tribe.name,256)) throw new Error('Invalid ranking cache tribe.');
                    tribe={id:row.tribe.id,name:row.tribe.name,href:base?gameURL(base,{screen:'info_ally',id:row.tribe.id}):undefined};
                }
                return {id:row.id,name:row.name,...(partial?{pending}:playerScores(row)),classes,tribe,href:base?gameURL(base,{screen:'info_player',id:row.id}):undefined,scavenge:row.scavenge,loot:row.loot,villages:row.villages,total,scavengeDate:row.scavengeDate,lootDate:row.lootDate,villagesDate:row.villagesDate};
            }).sort((a,b)=>b.total-a.total || numericIDs.compare(a.id,b.id));
            result.forEach((row,index)=>{row.rank=index && row.total===result[index-1].total ? result[index-1].rank : index+1;});
            return result;
        }
        const validTime=value=>Number.isSafeInteger(value) && value>0 && !Number.isNaN(new Date(value).getTime());
        const publicRecords=rows=>rows.map(row=>({id:row.id,name:row.name,...(row.pending?{pending:row.pending}:playerScores(row)),classes:row.classes,tribe:row.tribe ? {id:row.tribe.id,name:row.tribe.name} : null,scavenge:row.scavenge,loot:row.loot,villages:row.villages,total:row.total,scavengeDate:row.scavengeDate,lootDate:row.lootDate,villagesDate:row.villagesDate}));
        function normalizedSnapshot(snapshot,base,world,includeVillages) {
            if(!snapshot || snapshot.schema!==schema || snapshot.complete!==true || snapshot.world!==world || !validTime(snapshot.loadedAt))return undefined;
            if((snapshot.includeVillages===undefined?true:snapshot.includeVillages)!==includeVillages)return undefined;
            try{return {rows:normalizeRows(snapshot.rows,base),loadedAt:snapshot.loadedAt,includeVillages};}catch{return undefined;}
        }
        // A partial has no export overlay or history. Only its known record
        // values contribute to totals. Missing records must stay unknown.
        function normalizePartial(value,base,world){
            const {loadedAt,includeVillages,loadedPages,totalPages}=value;
            const maxPages=(includeVillages?3:2)*MAX_PAGES_PER_CATEGORY;
            if(value.complete!==false||typeof includeVillages!=='boolean'||!validTime(loadedAt)||
                value.world!==undefined&&value.world!==world||!value.rows?.length||
                !Number.isInteger(loadedPages)||loadedPages<1||loadedPages>maxPages||
                totalPages!==null&&(!Number.isInteger(totalPages)||totalPages<loadedPages||totalPages>maxPages)||
                !Array.isArray(value.gaps)||!value.gaps.length||value.gaps.length>maxPages||
                TYPES.some(type=>typeof value.completedSources?.[type]!=='boolean')||
                !includeVillages&&value.completedSources.loot_vil)throw new Error('Invalid partial ranking.');
            const completedSources=Object.fromEntries(TYPES.map(type=>[type,value.completedSources[type]]));
            const gaps=Array.from(value.gaps,({type,offset,missing,rank,reason,skipped,detail})=>{
                const coverage=reason==='coverage';
                const validPosition=coverage?offset===null&&missing===null&&rank===null&&skipped===undefined:
                    Number.isSafeInteger(offset)&&offset>=0;
                if(!TYPES.includes(type)||completedSources[type]||!includeVillages&&type==='loot_vil'||
                    !validPosition||missing!==1&&missing!==null||
                    rank!==null&&(!Number.isSafeInteger(rank)||rank<=offset||missing!==1)||
                    reason!==undefined&&!coverage&&!['incomplete','movement','budget'].includes(reason)||
                    skipped!==undefined&&skipped!==true||detail!==undefined&&!validText(detail,256)){
                    throw new Error('Invalid partial ranking gap.');
                }
                const gap={type,offset,missing,rank};
                if(reason)gap.reason=reason;
                if(skipped)gap.skipped=true;
                if(detail)gap.detail=detail;
                return gap;
            });
            const rows=normalizeRows(value.rows,base,{includeVillages,completedSources});
            return {world,complete:false,includeVillages,loadedAt,loadedPages,totalPages,completedSources,gaps,rows:base?rows:publicRecords(rows)};
        }
        function storedPartial(value,base,world,includeVillages){
            if(value?.schema!==schema||value.world!==world||value.includeVillages!==includeVillages)return null;
            try{return normalizePartial(value,base,world);}catch{return null;}
        }
        // Cleanup is optional. Suppress only errors for the partial key, so
        // losing or failing to delete a preview cannot abort a Full save.
        function expirePartial(store,key,loadedAt){
            const ignore=event=>event.preventDefault();
            try{
                const request=store.get(key+'|partial');
                request.onerror=ignore;
                request.onsuccess=()=>{
                    if(request.result?.loadedAt<=loadedAt){
                        try{store.delete(key+'|partial').onerror=ignore;}catch{/* Read checks the Full timestamp too. */}
                    }
                };
            }catch{/* Leave the separate partial key alone. */}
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
                let tx,value,failure=null,readTimer;
                const cancel=()=>{failure=new Error('Ranking cache operation cancelled.');try{tx.abort();}catch(_){/* A committed transaction cannot be rolled back. */}};
                const cleanup=()=>{if(readTimer!==undefined)window.clearTimeout(readTimer);signal?.removeEventListener('abort',cancel);db.close();};
                try {
                    aborted(signal);
                    tx=db.transaction(storeName,mode);
                    tx.oncomplete=()=>{cleanup();resolve(value);};
                    tx.onerror=()=>{failure=tx.error || failure;};
                    tx.onabort=()=>{cleanup();reject(failure || tx.error || new Error('Ranking cache transaction aborted.'));};
                    signal?.addEventListener('abort',cancel,{once:true});
                    // A database can open normally while a different tab holds
                    // the store lock. Don't keep startup waiting indefinitely.
                    if(mode==='readonly')readTimer=window.setTimeout(()=>{
                        failure=new Error('Ranking cache read timed out.');
                        try{tx.abort();}catch{/* The completion event is already pending. */}
                    },3000);
                    const request=operation(tx.objectStore(storeName),result=>{value=result;},error=>{failure=error;tx.abort();});
                    if(request){request.onsuccess=()=>{value=request.result;};request.onerror=()=>{failure=request.error;};}
                } catch(error) {
                    if(tx) {failure=error;try{tx.abort();}catch(_){cleanup();reject(error);}}
                    else {cleanup();reject(error);}
                }
            });
        }
        // Keep the original full/previous snapshot intact. Only the small timeline is
        // rewritten on every refresh. Each retained observation has its own IndexedDB key.
        const hour=3600000,day=24*hour,maxHistoryEntries=256;
        // Bit order follows the five score columns of the existing packed tuple.
        const allScores=(1<<PLAYER_SNAPSHOT_SCORES.length)-1;
        // Public export membership differs from the ranking roster. Keep just
        // the numeric fields, in separate blobs that player reads never open.
        function checkedRoster(rows,copy=false){
            if(!Array.isArray(rows)||!rows.length||rows.length>continentMaximumRows)return null;
            const ids=new Set(),result=copy?[]:rows;
            for(const row of rows){
                if(!Array.isArray(row)||row.length!==8)return null;
                const [id,tribe,villages,points]=row;
                if(!validId(id)||ids.has(id)||tribe!=='0'&&!validId(tribe)||
                    !validSnapshotScore(villages)||!validSnapshotScore(points))return null;
                for(let i=4;i<8;i++)if(row[i]!==null&&!validSnapshotScore(row[i]))return null;
                ids.add(id);
                if(copy)result.push([...row]);
            }
            return result;
        }
        function addTribes(next,rows){
            if(rows==null||Array.isArray(rows)&&!rows.length)return;
            next.roster=checkedRoster(rows,true);
            if(!next.roster)throw new Error('Invalid tribe roster.');
            next.meta.tribeCount=next.roster.length;
        }
        function memberPositionData(roster,positions){
            if(!positions||Object.prototype.toString.call(positions)!=='[object Object]')return null;
            const occupied=new Uint8Array(continentMaximumRows),result={};
            let count=0;
            for(const [id,tribe] of roster){
                if(tribe==='0'||!Object.hasOwn(positions,id))continue;
                const villages=positions[id];
                if(!Array.isArray(villages)||!villages.length||villages.length>continentMaximumRows-count)return null;
                for(const position of villages){
                    if(!validPosition(position)||occupied[position])return null;
                    occupied[position]=1;
                }
                result[id]=[...villages];
                count+=villages.length;
            }
            return {positions:result,count};
        }
        function copyTribeCounts(entry,meta){
            if(Number.isInteger(entry?.tribeCount)&&entry.tribeCount>0&&entry.tribeCount<=continentMaximumRows){
                meta.tribeCount=entry.tribeCount;
                if(Number.isInteger(entry.positionCount)&&entry.positionCount>=0&&entry.positionCount<=continentMaximumRows){
                    meta.positionCount=entry.positionCount;
                }
            }
            return meta;
        }
        function tribeBlob(context,item,kind,receive){
            const {key,get}=context,{loadedAt,fullLoadedAt}=item;
            get([key,loadedAt,kind],blob=>{
                const valid=blob?.schema===schema&&blob.key===key&&blob.loadedAt===loadedAt&&blob.fullLoadedAt===fullLoadedAt;
                receive(valid?blob:null);
            });
        }
        function readRoster(context,item,receive){
            if(!item?.tribeCount)return receive(null);
            tribeBlob(context,item,'tribe',blob=>{
                receive(blob?.roster?.length===item.tribeCount?checkedRoster(blob.roster):null);
            });
        }
        function readTribes(context,time,receive){
            const item=context.entries.find(entry=>entry.loadedAt===time);
            readRoster(context,item,roster=>{
                if(!roster)return receive(null);
                const result={loadedAt:time,roster,positions:null};
                if(item.positionCount===undefined)return receive(result);
                tribeBlob(context,item,'tribeMap',blob=>{
                    const map=memberPositionData(roster,blob?.positions);
                    if(map?.count===item.positionCount)result.positions=map.positions;
                    receive(result);
                });
            });
        }
        function checkedIndex(index,key) {
            if(index?.schema!==schema || index.key!==key || !Array.isArray(index.entries) || index.entries.length>maxHistoryEntries)return null;
            const entries=[];
            for(const item of index.entries){
                if(!item || !validTime(item.loadedAt) || !validTime(item.fullLoadedAt) || item.fullLoadedAt>item.loadedAt ||
                    !Number.isInteger(item.count) || item.count<0 || item.count>500000 || typeof item.stats!=='boolean' ||
                    entries.length && entries.at(-1).loadedAt<=item.loadedAt)return null;
                const {loadedAt,fullLoadedAt,count,stats,scoreMask}=item;
                if(scoreMask!==undefined&&(!Number.isInteger(scoreMask)||scoreMask<0||scoreMask>allScores||Boolean(scoreMask)!==stats))return null;
                entries.push(copyTribeCounts(item,{loadedAt,fullLoadedAt,count,stats,scoreMask}));
            }
            return entries;
        }
        function access(base,includeVillages,mode,signal,operation,timelineOnly=false) {
            if(typeof includeVillages!=='boolean')throw new Error('Invalid ranking cache mode.');
            const world=worldFor(base),key=includeVillages?world:world+'|resources';
            return transaction(mode,(store,done,fail)=>{
                const get=(id,receive)=>{
                    const request=store.get(id);
                    request.onsuccess=()=>{try{receive(request.result);}catch(error){fail(error);}};
                };
                get(key+'|history',index=>{
                    const entries=checkedIndex(index,key);
                    const startedAt=validTime(index?.startedAt)&&index.startedAt<=entries?.[0]?.loadedAt?index.startedAt:undefined;
                    const context={store,done,get,key,world,startedAt,entries:entries||[],corrupt:index!==undefined&&!entries};
                    // New indexes pin both compact full snapshots. Only legacy modes
                    // need to read the entire saved ranking to find missing dates.
                    if(timelineOnly && entries?.length && index.indexedFull===true)operation(context);
                    else get(key,snapshot=>operation({...context,snapshot}));
                });
            },signal);
        }
        function observation(rows,loadedAt,fullLoadedAt) {
            const full=loadedAt===fullLoadedAt,ids=new Set();
            let scoreMask=0;
            if(!Array.isArray(rows) || rows.length>500000)throw new Error('Invalid history roster.');
            // Tuple order is ID, points, ODA, ODD, ODS, OD total and, for full reads,
            // scavenged, plundered, villages, tribe ID. No names, URLs or game context.
            const data=Array.from(rows,row=>{
                if(!row || !validId(row.id) || ids.has(row.id) || row.pending && Object.values(row.pending).some(Boolean))throw new Error('Invalid or duplicate history player.');
                ids.add(row.id);
                const values=[row.id];
                for(const [i,field] of PLAYER_SNAPSHOT_SCORES.entries()){
                    const value=row[field];
                    if(value!==null && !validSnapshotScore(value))throw new Error('Invalid or incomplete history scores.');
                    if(value!==null)scoreMask|=1<<i;
                    values.push(value);
                }
                if(full)values.push(row.scavenge,row.loot,row.villages,row.tribe?.id??null);
                return values;
            });
            return {meta:{loadedAt,fullLoadedAt,count:data.length,stats:Boolean(scoreMask),scoreMask},data};
        }
        function unpack(blob,key,item) {
            const {loadedAt,fullLoadedAt,count}=item,full=loadedAt===fullLoadedAt;
            if(blob?.schema!==schema || blob.key!==key || blob.loadedAt!==loadedAt || blob.fullLoadedAt!==fullLoadedAt ||
                !Array.isArray(blob.data) || blob.data.length!==count)return null;
            const ids=new Set(),records=[],stats=[];
            let scoreMask=0;
            for(const values of blob.data){
                if(!Array.isArray(values) || values.length!==(full?10:6))return null;
                const id=values[0];
                if(!validId(id) || ids.has(id))return null;
                ids.add(id);
                const scores={id};
                for(const [i,field] of PLAYER_SNAPSHOT_SCORES.entries()){
                    const value=values[i+1];
                    if(value!==null && !validSnapshotScore(value))return null;
                    if(value!==null)scoreMask|=1<<i;
                    scores[field]=value;
                }
                stats.push(scores);
                if(full){
                    const scavenge=values[6],loot=values[7],villages=values[8],tribe=values[9];
                    if(![scavenge,loot,villages].every(validSnapshotScore) || tribe!==null&&!validId(tribe))return null;
                    const total=scavenge+loot;
                    if(!validSnapshotScore(total))return null;
                    const prior=records.at(-1);
                    if(prior && prior.total<total)return null;
                    const rank=prior?.total===total?prior.rank:records.length+1;
                    records.push({id,scavenge,loot,villages,total,rank,tribe:tribe?{id:tribe}:null});
                }
            }
            if(item.stats!==Boolean(scoreMask)||item.scoreMask!==undefined&&item.scoreMask!==scoreMask)return null;
            return {records,stats,ids};
        }
        function retain(entries,fullLoadedAt,statsLoadedAt,previousAt) {
            const keep=new Set([fullLoadedAt,statsLoadedAt]);
            if(previousAt)keep.add(previousAt);
            // Quick scores cannot age out records. A score from a different
            // export cannot fill a gap in a particular category's history.
            const scores=entries.filter(item=>item.stats);
            const timelines=[[entries.filter(isFull),fullLoadedAt],[scores,statsLoadedAt]];
            for(let i=0;i<PLAYER_SNAPSHOT_SCORES.length;i++){
                const source=scores.filter(item=>item.scoreMask&(1<<i));
                if(source.length&&source.length!==scores.length)timelines.push([source,statsLoadedAt]);
            }
            // Reserve the current comparison windows first in case sparse
            // categories and legacy observations together hit the index bound.
            for(const [source,latest] of timelines)for(const days of [1,7,30]){
                const candidate=source.find(item=>eligible(item.loadedAt,latest,days));
                if(candidate)keep.add(candidate.loadedAt);
            }
            for(const [source,latest] of timelines){
                const buckets=new Set();
                let newer=Infinity;
                for(const [i,entry] of source.entries()){
                    const age=latest-entry.loadedAt;
                    if(age<0 || age>31*day)continue;
                    const size=age<=day?hour:age<=7*day?12*hour:day;
                    const bucket=size+'|'+Math.floor(entry.loadedAt/size);
                    // A sample covers targets from its timestamp through the next 24h.
                    // Drop it only if the retained newer and next older samples cover
                    // that entire interval. This also pins both sides of sparse gaps.
                    if(!buckets.has(bucket) || !source[i+1] || newer-source[i+1].loadedAt>day){
                        keep.add(entry.loadedAt);
                        newer=entry.loadedAt;
                        buckets.add(bucket);
                    }
                }
            }
            // Older indexes have only an any-score flag. Keep those existing
            // compact readings within the horizon without scanning every blob.
            for(const item of scores){
                if(item.scoreMask===undefined&&statsLoadedAt-item.loadedAt<=31*day)keep.add(item.loadedAt);
            }
            return keep.size<=maxHistoryEntries?keep:new Set([...keep].slice(0,maxHistoryEntries));
        }
        function saveObservation({store,key,entries},next,legacy,previousAt,startedAt) {
            const additions=new Map([[next.meta.loadedAt,next]]);
            for(const old of legacy){
                if(old && !additions.has(old.loadedAt) && !entries.some(entry=>entry.loadedAt===old.loadedAt)){
                    additions.set(old.loadedAt,observation(old.rows,old.loadedAt,old.loadedAt));
                }
            }
            const combined=entries.filter(item=>!additions.has(item.loadedAt));
            for(const {meta} of additions.values())combined.push(meta);
            combined.sort((a,b)=>b.loadedAt-a.loadedAt);
            const keep=retain(combined,next.meta.fullLoadedAt,next.meta.loadedAt,previousAt);
            for(const item of entries)if(!keep.has(item.loadedAt)){
                store.delete([key,item.loadedAt]);
                store.delete([key,item.loadedAt,'tribe']);
                store.delete([key,item.loadedAt,'tribeMap']);
            }
            if(next.roster){
                const {loadedAt,fullLoadedAt}=next.meta;
                store.put({schema,key,loadedAt,fullLoadedAt,roster:next.roster},[key,loadedAt,'tribe']);
            }
            for(const [time,{meta,data}] of additions){
                if(keep.has(time))store.put({schema,key,loadedAt:time,fullLoadedAt:meta.fullLoadedAt,data},[key,time]);
            }
            store.put({schema,key,indexedFull:true,startedAt,entries:combined.filter(item=>keep.has(item.loadedAt))},key+'|history');
        }
        const staleRanking=()=>Object.assign(new Error('Stale or invalid ranking cache. Reload the latest saved ranking.'),{code:'STALE_RANKING_SNAPSHOT'});
        // A suspended tab can finish after a later collection. Check the last
        // committed start inside the write transaction, across both kinds of
        // ranking saves. Older indexes have only the completion timestamp.
        function checkOrder(context,fullAt,loadedAt,startedAt=loadedAt){
            const indexedAt=context.entries[0]?.loadedAt;
            const latest=Math.max(fullAt||0,indexedAt||0);
            const lastStart=latest===indexedAt?context.startedAt??latest:latest;
            if(!validTime(startedAt)||startedAt>loadedAt||lastStart>=startedAt||latest>=loadedAt)throw staleRanking();
            return startedAt;
        }
        function requireFull({snapshot,world,entries,corrupt},includeVillages,fullLoadedAt) {
            if(corrupt || !validTime(fullLoadedAt) || snapshot?.loadedAt!==fullLoadedAt ||
                entries[0]?.fullLoadedAt>fullLoadedAt)throw staleRanking();
            const current=normalizedSnapshot(snapshot,null,world,includeVillages);
            if(!current)throw staleRanking();
            return current;
        }
        const isFull=item=>item.loadedAt===item.fullLoadedAt;
        const eligible=(time,source,days)=>validTime(source) && time<=source-days*day && time>=source-(days+1)*day;
        function embeddedPrevious({snapshot,world,entries},includeVillages) {
            // An older compact index could omit the embedded previous full.
            const raw=snapshot?.previous;
            return entries.find(item=>isFull(item)&&item.loadedAt===raw?.loadedAt)
                || normalizedSnapshot(raw,null,world,includeVillages);
        }
        function timeline({snapshot,world,entries},includeVillages) {
            if(!snapshot)return {choices:entries,legacy:new Map()};
            const legacy=new Map();
            for(const raw of [snapshot,snapshot.previous]){
                const old=normalizedSnapshot(raw,null,world,includeVillages);
                if(old)legacy.set(old.loadedAt,observation(old.rows,old.loadedAt,old.loadedAt));
            }
            const choices=entries.filter(entry=>!legacy.has(entry.loadedAt));
            for(const {meta} of legacy.values())choices.push(meta);
            choices.sort((a,b)=>b.loadedAt-a.loadedAt);
            return {choices,legacy};
        }
        function readObservation({key,get},legacy,item,receive){
            const {loadedAt}=item,old=legacy.get(loadedAt);
            const consume=blob=>receive(unpack(blob,key,item));
            if(old)consume({schema,key,loadedAt,fullLoadedAt:loadedAt,data:old.data});
            else get([key,loadedAt],consume);
        }
        function selectPeriod(context,{choices,legacy},days,fullLoadedAt,statsLoadedAt,matches,receive){
            const result={records:null,stats:null};
            // Read just the nearest applicable blobs. A damaged sample is never treated as zero.
            let cursor=0;
            function advance(){
                while(cursor<choices.length){
                    const item=choices[cursor++],{loadedAt}=item;
                    const records=!result.records && isFull(item) && eligible(loadedAt,fullLoadedAt,days);
                    const stats=!result.stats && item.stats && eligible(loadedAt,statsLoadedAt,days);
                    if(!records && !stats)continue;
                    readObservation(context,legacy,item,decoded=>{
                        if(decoded && records)result.records={rows:decoded.records,loadedAt};
                        if(decoded && stats && (!matches||matches(decoded.stats)))result.stats={rows:decoded.stats,loadedAt};
                        advance();
                    });
                    return;
                }
                receive(result);
            }
            advance();
        }
        function describeTimeline({choices},fullLoadedAt,statsLoadedAt){
            const periods={};
            for(const days of [1,7,30]){
                periods[days]={
                    records:choices.find(item=>isFull(item)&&eligible(item.loadedAt,fullLoadedAt,days))?.loadedAt??null,
                    stats:choices.find(item=>item.stats&&eligible(item.loadedAt,statsLoadedAt,days))?.loadedAt??null
                };
            }
            // Estimate only this mode from row counts. Packed numeric tuples and
            // the two retained public rosters have very different storage costs.
            let bytes=0,rosters=0;
            for(const item of choices){
                bytes+=128+item.count*(isFull(item)?80:48);
                if(item.tribeCount)bytes+=128+item.tribeCount*64;
                if(item.positionCount!==undefined)bytes+=128+item.positionCount*16;
                if(isFull(item)&&rosters++<2)bytes+=128+item.count*256;
            }
            const storedAt=choices.find(isFull)?.loadedAt??null;
            const retained=storedAt&&choices[0].fullLoadedAt===storedAt&&!isFull(choices[0])?2:1;
            return {count:choices.length,oldestAt:choices.at(-1)?.loadedAt??null,bytes,periods,storedAt,retained};
        }
        async function readPlayersHistory(base,{ids,includeVillages=true,fullLoadedAt,statsLoadedAt=fullLoadedAt,currentRows,signal}={}) {
            aborted(signal);
            if(!Array.isArray(ids)||!ids.length||ids.length>5||!validTime(fullLoadedAt)||
                statsLoadedAt!==null&&(!validTime(statsLoadedAt)||statsLoadedAt<fullLoadedAt)){
                throw new Error('Invalid player history selection.');
            }
            const histories=new Map();
            for(const id of ids){
                if(!validId(id)||histories.has(id))throw new Error('Invalid player history selection.');
                histories.set(id,[]);
            }
            const matches=currentRows&&statsLoadedAt?scoreMatcher(currentRows):null;
            return access(base,includeVillages,'readonly',signal,context=>{
                const {choices,legacy}=timeline(context,includeVillages);
                // A newer refresh in another tab must not extend the displayed
                // timeline. Decode one observation at a time for the whole selection.
                let cursor=choices.length;
                function advance(){
                    if(!cursor)return context.done(histories);
                    const item=choices[--cursor];
                    if(item.fullLoadedAt>fullLoadedAt||item.loadedAt>(statsLoadedAt??fullLoadedAt))return context.done(histories);
                    readObservation(context,legacy,item,decoded=>{
                        // The comparison date is shared with the main ranking,
                        // even when a score is missing for every selected player.
                        const comparableStats=Boolean(decoded&&statsLoadedAt&&item.stats&&(!matches||matches(decoded.stats)));
                        const selected=new Map();
                        if(decoded)for(let i=0;i<decoded.stats.length;i++){
                            const scores=decoded.stats[i];
                            if(!histories.has(scores.id))continue;
                            // Both arrays follow the same packed order. Quick has no records.
                            selected.set(scores.id,{scores,record:decoded.records[i]});
                            if(selected.size===histories.size)break;
                        }
                        for(const [id,samples] of histories){
                            const {record,scores}=selected.get(id)||{};
                            samples.push({
                                loadedAt:item.loadedAt,fullLoadedAt:item.fullLoadedAt,full:isFull(item),
                                valid:Boolean(decoded),comparableStats,...playerScores(scores||{}),
                                total:record?.total??null,loot:record?.loot??null,scavenge:record?.scavenge??null,
                                villages:includeVillages?record?.villages??null:null,rank:record?.rank??null
                            });
                        }
                        advance();
                    });
                }
                advance();
            },true);
        }
        return {
            // Older development builds could save rankings without a shared start
            // marker. Only consult both modes on first use of the hourly gate.
            async lastFullCollection(base) {
                const world=worldFor(base);
                return transaction('readonly',(store,done)=>{
                    const full=store.get(world),resources=store.get(world+'|resources');
                    resources.onsuccess=()=>{
                        const time=value=>value?.world===world&&value.complete===true&&validTime(value.loadedAt)?value.loadedAt:0;
                        done(Math.max(time(full.result),time(resources.result)));
                    };
                });
            },
            async readPartial(base,{includeVillages=true,signal}={}) {
                return access(base,includeVillages,'readonly',signal,({world,key,entries,snapshot,get,done})=>{
                    const fullAt=entries[0]?.fullLoadedAt??snapshot?.loadedAt??0;
                    get(key+'|partial',saved=>done(saved?.loadedAt>fullAt?storedPartial(saved,base,world,includeVillages):null));
                },true);
            },
            async writePartial(base,partial,{signal}={}) {
                aborted(signal);
                const saved=normalizePartial(partial,null,worldFor(base));
                const {includeVillages,loadedAt}=saved;
                // Check both dates in the same transaction. Quick may have
                // finished after this partial, but it does not replace records.
                return access(base,includeVillages,'readwrite',signal,({world,key,entries,snapshot,get,store,done})=>{
                    if((entries[0]?.fullLoadedAt??snapshot?.loadedAt??0)>=loadedAt)return done(false);
                    get(key+'|partial',prior=>{
                        if(prior?.loadedAt>=loadedAt&&storedPartial(prior,null,world,includeVillages))return done(false);
                        store.put({schema,...saved},key+'|partial');
                        done(true);
                    });
                },true);
            },
            async read(base,{includeVillages=true,signal,fullAfter}={}) {
                return access(base,includeVillages,'readonly',signal,({snapshot,world,key,entries,get,done})=>{
                    // A coverage check only needs a more recent Full. Skip
                    // profile URLs, comparisons and Quick statistics for it.
                    if(fullAfter!==undefined){
                        if(!(snapshot?.loadedAt>fullAfter))return done(null);
                        return done(normalizedSnapshot(snapshot,null,world,includeVillages)??null);
                    }
                    const current=normalizedSnapshot(snapshot,base,world,includeVillages);
                    if(!current)return done(null);
                    const previous=normalizedSnapshot(snapshot.previous,base,world,includeVillages);
                    if(previous)current.previous=previous;
                    const latest=entries[0];
                    if(!latest || latest.fullLoadedAt!==current.loadedAt || latest.loadedAt<=current.loadedAt)return done(current);
                    get([key,latest.loadedAt],blob=>{
                        const quick=unpack(blob,key,latest);
                        if(quick && quick.ids.size===current.rows.length && current.rows.every(row=>quick.ids.has(row.id))){
                            current.quick={loadedAt:latest.loadedAt,rows:quick.stats};
                        }
                        done(current);
                    });
                });
            },
            async write(base,rows,loadedAt,options) {
                aborted(options?.signal);
                if(options?.complete!==true) throw new Error('Only a complete ranking snapshot can be cached.');
                if(!validTime(loadedAt)) throw new Error('Invalid ranking cache load time.');
                const includeVillages=options.includeVillages===undefined ? true : options.includeVillages;
                const records=publicRecords(normalizeRows(rows,null));
                const next=observation(records,loadedAt,loadedAt);
                addTribes(next,options.tribeRoster);
                return access(base,includeVillages,'readwrite',options.signal,context=>{
                    const {world,key,store,snapshot,done}=context;
                    const previous=normalizedSnapshot(snapshot,base,world,includeVillages);
                    const startedAt=checkOrder(context,previous?.loadedAt,loadedAt,options.startedAt);
                    const saved={schema,world,complete:true,loadedAt,includeVillages,rows:records};
                    if(previous)saved.previous={schema,world,complete:true,loadedAt:previous.loadedAt,includeVillages,rows:publicRecords(previous.rows)};
                    saveObservation(context,next,[previous,embeddedPrevious(context,includeVillages)],previous?.loadedAt,startedAt);
                    store.put(saved,key);
                    expirePartial(store,key,loadedAt);
                    done({previous});
                });
            },
            async checkQuick(base,{includeVillages=true,fullLoadedAt,signal}={}) {
                return access(base,includeVillages,'readonly',signal,context=>{
                    if(!requireFull(context,includeVillages,fullLoadedAt).rows.length)throw staleRanking();
                });
            },
            async describe(base,{includeVillages=true,fullLoadedAt,statsLoadedAt,currentRows}={}) {
                return access(base,includeVillages,'readonly',undefined,context=>{
                    const history=timeline(context,includeVillages);
                    if(fullLoadedAt===undefined)fullLoadedAt=history.choices.find(isFull)?.loadedAt;
                    if(statsLoadedAt===undefined)statsLoadedAt=history.choices.find(item=>item.stats)?.loadedAt;
                    const summary=describeTimeline(history,fullLoadedAt,statsLoadedAt);
                    // The panel must report the same usable samples as readHistory,
                    // even if an indexed blob is missing or damaged.
                    if(!currentRows)return context.done(summary);
                    const matches=statsLoadedAt?scoreMatcher(currentRows):null;
                    const periods=[1,7,30].filter(days=>summary.periods[days].records||summary.periods[days].stats);
                    function verify(){
                        if(!periods.length)return context.done(summary);
                        const days=periods.shift();
                        selectPeriod(context,history,days,fullLoadedAt,statsLoadedAt,matches,({records,stats})=>{
                            summary.periods[days]={records:records?.loadedAt??null,stats:stats?.loadedAt??null};
                            verify();
                        });
                    }
                    verify();
                },true);
            },
            async clearHistory(base,{includeVillages=true,fullLoadedAt,signal}={}) {
                return access(base,includeVillages,'readwrite',signal,context=>{
                    const {key,store,entries,world,get}=context;
                    const current=requireFull(context,includeVillages,fullLoadedAt);
                    const latest=entries[0];
                    const clear=overlay=>{
                        const full=observation(current.rows,fullLoadedAt,fullLoadedAt);
                        copyTribeCounts(entries.find(item=>item.loadedAt===fullLoadedAt),full.meta);
                        const retained=overlay?[latest,full.meta]:[full.meta];
                        // Only the keys of compact samples in the selected mode may
                        // be removed. Include orphaned samples left by an old index.
                        const range=window.IDBKeyRange?.bound([key,0],[key,Number.MAX_SAFE_INTEGER]);
                        const keys=store.getAllKeys(range);
                        keys.onsuccess=()=>{
                            for(const id of keys.result){
                                if(Array.isArray(id)&&id[0]===key&&validTime(id[1])&&
                                    (id.length===2||id.length===3&&['tribe','tribeMap'].includes(id[2]))&&
                                    !retained.some(item=>item.loadedAt===id[1]))store.delete(id);
                            }
                        };
                        store.put({schema,key,loadedAt:fullLoadedAt,fullLoadedAt,data:full.data},[key,fullLoadedAt]);
                        store.put({schema,key,indexedFull:true,startedAt:context.startedAt,entries:retained},key+'|history');
                        store.put({schema,world,complete:true,includeVillages,loadedAt:fullLoadedAt,rows:publicRecords(current.rows)},key);
                        // The clearing tab may have missed a Quick update. Return the
                        // exact overlay kept by this transaction once it commits.
                        context.done(overlay?{loadedAt:latest.loadedAt,rows:overlay.stats}:null);
                    };
                    if(latest?.fullLoadedAt===fullLoadedAt&&latest.loadedAt>fullLoadedAt){
                        get([key,latest.loadedAt],blob=>{
                            const quick=unpack(blob,key,latest);
                            if(!quick || quick.ids.size!==current.rows.length || !current.rows.every(row=>quick.ids.has(row.id)))throw staleRanking();
                            clear(quick);
                        });
                    }else clear(null);
                });
            },
            async writeQuick(base,rows,loadedAt,{includeVillages=true,fullLoadedAt,signal,startedAt=loadedAt,tribeRoster}={}) {
                aborted(signal);
                if(!validTime(fullLoadedAt) || !validTime(loadedAt) || loadedAt<=fullLoadedAt)throw new Error('Invalid or stale quick update time.');
                const next=observation(rows,loadedAt,fullLoadedAt);
                addTribes(next,tribeRoster);
                return access(base,includeVillages,'readwrite',signal,context=>{
                    const current=requireFull(context,includeVillages,fullLoadedAt);
                    checkOrder(context,fullLoadedAt,loadedAt,startedAt);
                    const ids=new Set(next.data.map(values=>values[0]));
                    if(!ids.size || ids.size!==current.rows.length || current.rows.some(row=>!ids.has(row.id)))throw new Error('Quick update must match the complete ranking roster.');
                    const previous=embeddedPrevious(context,includeVillages);
                    saveObservation(context,next,[current,previous],previous?.loadedAt,startedAt);
                });
            },
            async writeTribeMap(base,{includeVillages=true,loadedAt,positions,signal}={}){
                aborted(signal);
                if(!validTime(loadedAt))throw new Error('Invalid tribe map time.');
                return access(base,includeVillages,'readwrite',signal,context=>{
                    const {key,store,entries,done,startedAt}=context;
                    const item=entries.find(entry=>entry.loadedAt===loadedAt);
                    // A late map cannot recreate an observation pruned or
                    // cleared while its download was in flight.
                    readRoster(context,item,roster=>{
                        if(!roster)return done(false);
                        const map=memberPositionData(roster,positions);
                        if(!map)throw new Error('Invalid tribe village positions.');
                        item.positionCount=map.count;
                        store.put({schema,key,loadedAt,fullLoadedAt:item.fullLoadedAt,positions:map.positions},[key,loadedAt,'tribeMap']);
                        store.put({schema,key,indexedFull:true,startedAt,entries},key+'|history');
                        done(true);
                    });
                },true);
            },
            async readTribeHistory(base,{includeVillages=true,loadedAt,previousAt=null,signal}={}){
                aborted(signal);
                if(loadedAt==null)return {current:null,previous:null};
                if(!validTime(loadedAt)||previousAt!=null&&(!validTime(previousAt)||previousAt>=loadedAt)){
                    throw new Error('Invalid tribe history dates.');
                }
                return access(base,includeVillages,'readonly',signal,context=>{
                    readTribes(context,loadedAt,current=>{
                        if(previousAt==null)return context.done({current,previous:null});
                        readTribes(context,previousAt,previous=>context.done({current,previous}));
                    });
                },true);
            },
            readPlayersHistory,
            async readPlayerHistory(base,{id,...options}={}) {
                const histories=await readPlayersHistory(base,{...options,ids:[id]});
                return histories.get(id);
            },
            async readHistory(base,{includeVillages=true,days,fullLoadedAt,statsLoadedAt=fullLoadedAt,currentRows}={}) {
                if(![1,7,30].includes(days) || !validTime(fullLoadedAt) || (statsLoadedAt!==null && !validTime(statsLoadedAt)))throw new Error('Invalid history comparison period.');
                const matches=currentRows&&statsLoadedAt?scoreMatcher(currentRows):null;
                return access(base,includeVillages,'readonly',undefined,context=>{
                    selectPeriod(context,timeline(context,includeVillages),days,fullLoadedAt,statsLoadedAt,matches,context.done);
                },true);
            }
        };
    }
    // Source: src/shared/today.js
    function formatDuration(milliseconds) {
        const seconds=Math.round(Math.max(0,milliseconds)/100)/10;
        const minutes=Math.floor(seconds/60);
        return minutes ? `${minutes}m ${(seconds-minutes*60).toFixed(1)}s` : `${seconds.toFixed(1)}s`;
    }
    function personalRankingSelect(document,panel) {
        // The player chart also offers "scavenge". Skip panel controls before
        // choosing a category so they cannot hide the native ranking selector.
        return [...document.querySelectorAll('select')].find(el=>!panel?.contains(el)&&
            el.querySelector('option[value="scavenge"], option[value="loot_res"], option[value="loot_vil"]'));
    }
    function parsePersonalToday(document,type) {
        return readPersonalToday(document,type).part;
    }
    // Both the native panel and fetched category pages use the game's calendar.
    // The local computer can be on a different day from the current world.
    function serverDay(document) {
        const text=document.getElementById('serverDate')?.textContent.trim();
        const parts=/^(\d{1,2})([./])(\d{1,2})\2(\d{4})$/.exec(text||'');
        if(!parts)return null;
        const day=Number(parts[1]),month=Number(parts[3]),year=Number(parts[4]);
        const date=new Date(Date.UTC(year,month-1,day));
        if(year<1970||date.getUTCFullYear()!==year||date.getUTCMonth()!==month-1||date.getUTCDate()!==day)return null;
        return date.toISOString().slice(0,10);
    }

    const personalFields=['scavenge','loot','villages'];
    const validPersonalTime=time=>typeof time==='string'&&/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(time);
    function personalTimeRange(serverTimes){
        const times=personalFields.map(key=>serverTimes[key]).sort();
        return times[0]===times[2]?times[0]:times[0]+'–'+times[2];
    }
    // Older rows only carry the aggregate range. Its end is the latest
    // possible observation time for any one of the three categories.
    const personalTime=(row,key)=>row.serverTimes?.[key]??row.time.slice(-8);

    // One personal row per player and world. Never store names, navigation
    // context, computed percentages or the values observed on a single page.
    function createTodayCache(window,world) {
        const id=String(window.game_data?.player?.id??'');
        const initialWorld=window.game_data?.world;
        const sitter=()=>new URL(window.location.href).searchParams.get('t');
        const initialSitter=sitter();
        const key='sg-combined-records:today:v1:'+world+':'+id;
        const sameContext=()=>String(window.game_data?.player?.id??'')===id&&
            window.game_data?.world===initialWorld&&sitter()===initialSitter;
        const eligible=()=>/^[1-9]\d{0,29}$/.test(id)&&initialSitter===null&&sameContext();
        function normalize(value){
            if(typeof value?.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value.date)||typeof value.time!=='string')return null;
            const {date,time,scavenge,loot,villages,readAt}=value;
            const timestamp=Date.parse(date+'T00:00:00Z');
            if(!Number.isFinite(timestamp)||timestamp<0||new Date(timestamp).toISOString().slice(0,10)!==date)return null;
            const times=time.split('–');
            if(times.length>2||!times.every(validPersonalTime)||times[0]>times.at(-1))return null;
            let serverTimes;
            if(value.serverTimes!==undefined){
                serverTimes=Object.fromEntries(personalFields.map(key=>[key,value.serverTimes?.[key]]));
                if(!Object.values(serverTimes).every(validPersonalTime)||personalTimeRange(serverTimes)!==time)return null;
            }
            const total=scavenge+loot;
            if(![scavenge,loot,villages,total].every(validSnapshotScore)||
                !Number.isSafeInteger(readAt)||readAt<=0||readAt>Date.now())return null;
            return {date,time,scavenge,loot,villages,total,readAt,serverTimes};
        }
        // Check the whole saved timestamp before applying this tab's day filter.
        // A tab with yesterday's clock must not overwrite a newer tab's scores.
        function stored(){
            try{
                const raw=window.localStorage.getItem(key);
                return raw&&raw.length<=512?normalize(JSON.parse(raw)):null;
            }catch{return null;}
        }
        function read(){
            try{
                if(!eligible())return null;
                const day=serverDay(window.document);
                if(!day)return null;
                const saved=stored();
                if(saved&&saved.date<day)window.localStorage.removeItem(key);
                return saved?.date===day?saved:null;
            }catch{return null;}
        }
        function save(data,readAt,atStart){
            try{
                if(!eligible()||data.pageOnly||data.mixed||data.cached)return 'unavailable';
                const reading=normalize({...data,readAt,serverTimes:data.serverTimes});
                if(!reading||reading.date!==serverDay(window.document)||data.total!==reading.total)return 'unavailable';
                const previous=stored();
                // A slow last response must not authorize stale scores from earlier
                // pages to replace a newer complete reading saved by another tab.
                if(previous&&previous.date>reading.date)return 'superseded';
                if(previous&&previous.date===reading.date){
                    // The server clock only resolves seconds. If another tab
                    // saved during this read, preserve its complete set on a
                    // conflicting tie, even if the local write times also tie.
                    const changed=!atStart||atStart.date!==previous.date||atStart.readAt!==previous.readAt||
                        personalFields.some(key=>atStart[key]!==previous[key]||personalTime(atStart,key)!==personalTime(previous,key));
                    for(const key of personalFields){
                        const saved=personalTime(previous,key),incoming=personalTime(reading,key);
                        if(saved>incoming||changed&&saved===incoming&&previous[key]!==reading[key])return 'superseded';
                    }
                }
                const {date,time,scavenge,loot,villages,serverTimes}=reading;
                window.localStorage.setItem(key,JSON.stringify({date,time,scavenge,loot,villages,readAt,serverTimes}));
                return 'saved';
            }catch{return 'unavailable';}
        }
        return {read,save,sameContext,eligible};
    }
    // Historical notices can use the same label and bold-number layout.
    // Exclude known notices without restricting current scores to English.
    const personalBestLabel=/(?:\b(?:personal[\s-]+(?:best|record)|record\s+personnel|persoonlijk\s+record)\b|自己ベスト)/iu;
    function readPersonalToday(document,type,observe=false,select=personalRankingSelect(document)) {
        if(!TYPES.includes(type))throw new Error('Unsupported personal category.');
        checkGameAccess(document);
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
            if(personalBestLabel.test(prefix.normalize('NFKC')))continue;
            if(scores.length!==1)throw new Error('Today values unavailable: own current-day score is ambiguous.');
            candidates.push(score);
        }
        if(candidates.length!==1)throw new Error('Today values unavailable: own current-day score is missing or ambiguous.');
        const score=candidates[0];
        // Native number formatting uses plain text and spans. Hidden digits and
        // interactive markup must never be merged into a personal score.
        if(hiddenScoreText(score)||[...score.querySelectorAll('*')].some(el=>el.tagName!=='SPAN')){
            throw new Error('Today values unavailable: unsupported personal score markup.');
        }
        const dateText=document.querySelector('#serverDate')?.textContent.trim(),timeText=document.querySelector('#serverTime')?.textContent.trim();
        const match=/^(\d{1,2})([./])(\d{1,2})\2(\d{4})$/.exec(dateText||'');
        // Raw responses may use H:mm:ss before the game's clock script pads the hour.
        const timeMatch=/^([01]?\d|2[0-3]):([0-5]\d):([0-5]\d)$/.exec(timeText||'');
        if(!match||!timeMatch){
            const diagnostic=value=>value===undefined?'missing':value===''?'empty':value.length<=48&&/^[\d\s./:\-]+$/.test(value)?value:'unsupported text';
            throw new Error(`Today values unavailable: unsupported server date or time (date="${diagnostic(dateText)}", time="${diagnostic(timeText)}").`);
        }
        const time=timeMatch[1].padStart(2,'0')+':'+timeMatch[2]+':'+timeMatch[3];
        const date=serverDay(document);
        if(!date)throw new Error('Today values unavailable: invalid server date.');
        // A placeholder identifies the paragraph to watch, never a score to publish.
        if(observe&&/^(?:\.{3}|…|—|–|-|\?)?$/.test(score.textContent.trim()))return {score,date};
        const part={type,value:parseScore(score.textContent),date,time};
        return {part,score,date};
    }
    const nativeOwner=Symbol.for('sg-combined-records:native-owner:v1');
    const nativeReading=Symbol.for('sg-combined-records:native-reading:v1');
    function invalidateNativeToday(document){
        // The markup may still belong to the previous account, even after
        // switching back. Wait for a new number before attributing it again.
        document[nativeOwner]=()=>false;
        delete document[nativeReading];
    }
    function observePageToday(window,panel,callback) {
        const document=window.document;
        // A new launch may see the same markup with a later clock or a different
        // selection. Keep the last reading on this document only, never in storage.
        const pageDay=Symbol.for('sg-combined-records:native-day:v1');
        // The date can be valid before the clock or score is ready. Do not
        // give that markup a new day when the panel reopens after midnight.
        document[pageDay]??=serverDay(document);
        let last,unconfirmed;
        return observeNativeLabel(window,panel,()=>{
            const select=personalRankingSelect(document,panel),type=select?.value;
            if(!TYPES.includes(type))return null;
            let reading;
            try {reading=readPersonalToday(document,type,true,select);}
            catch {return null;}
            const {part,score,date}=reading;
            if(panel.contains(score))return null;
            document[pageDay]??=date;
            if(document[pageDay]!==date)return null;
            const label=score.parentElement;
            if(!part)return label;
            // A browser can restore a different select value before the game
            // replaces the score. Require a matching URL when it names a
            // category and a changed number before trusting a new selection.
            const urlType=new URL(window.location.href).searchParams.get('type');
            const initial=select.querySelector('option[selected]')?.value??(urlType||select.options[0]?.value);
            const previous=last||document[nativeReading];
            const changed=last?last.value!==part.value:unconfirmed!==undefined&&unconfirmed!==part.value;
            const staleCategory=previous&&previous.type!==type&&previous.value===part.value;
            const restoredSelection=initial&&initial!==type&&previous?.type!==type&&!changed;
            if(urlType&&urlType!==type||unconfirmed===part.value||staleCategory||restoredSelection){
                unconfirmed=part.value;
                return label;
            }
            unconfirmed=undefined;
            // Reformatting a number or advancing the clock cannot make an old score newer.
            if(previous&&part.time<previous.time)return label;
            if(previous?.value===part.value){
                if(!last){last=previous;callback({...previous},true);}
            }else{
                last={...part};
                if(callback(part)!==false)document[nativeReading]=last;
            }
            return label;
        });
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
        const serverTimes={scavenge:scavenge.time,loot:loot.time,villages:villages.time};
        const row={scavenge:scavenge.value,loot:loot.value,villages:villages.value,total,date:scavenge.date,time:personalTimeRange(serverTimes)};
        // Preserve the enumerable shape of the standalone reader's public result.
        return Object.defineProperty(row,'serverTimes',{value:serverTimes});
    }
    async function loadPersonalToday(options) {
        const {url,fetch:fetchPage,parseHTML,signal,initialValues,clock=()=>performance.now(),wait=pause,delay:requestedDelay=EDITION.minimumDelay}=options;
        const delay=editionDelay(requestedDelay);
        aborted(signal);
        if(initialValues!==undefined&&!(initialValues instanceof Map))throw new Error('Invalid initial personal today values.');
        const values=new Map([...(initialValues||[])].map(([type,part])=>[type,validatePersonalTodayPart(part,type)]));let lastStartedAt=null,cooldownUntil=0;
        if(new Set([...values.values()].map(part=>part.date)).size>1)throw new Error('Today values unavailable: initial server days differ.');
        const controller=new AbortController(),runSignal=controller.signal;
        let failure=null,startGate=Promise.resolve();
        const markStart=()=>{lastStartedAt=clock();};
        const stop=error=>{if(!failure)failure=error;controller.abort();};
        const cancel=()=>stop(new Error('Loading cancelled.'));
        signal?.addEventListener('abort',cancel,{once:true});
        if(signal?.aborted)cancel();
        // There are at most three missing categories. Only starts are serialized;
        // all response bodies can overlap while retaining the shared start interval.
        const jobs=TYPES.filter(type=>!values.has(type)).map(async type=>{
            let html,notBefore=0;
            try{
                const next=gameURL(url,{screen:'ranking',mode:'in_a_day',type,offset:0});
                for(let attempt=0;;attempt++){
                let request,responsePromise,response,retry=null;
                const start=startGate.then(async()=>{
                    aborted(runSignal);
                    while(true){const remaining=Math.max(lastStartedAt===null?0:delay-(clock()-lastStartedAt),cooldownUntil-clock(),notBefore-clock());if(remaining<=0)break;await wait(remaining,runSignal);aborted(runSignal);}
                    aborted(runSignal);
                    request=rankingAttempt(runSignal,signal);
                    markStart();
                    try{responsePromise=Promise.resolve(fetchPage(next,{credentials:'same-origin',redirect:'manual',cache:'no-store',signal:request.signal},markStart));}catch(error){responsePromise=Promise.reject(error);}
                    responsePromise.catch(()=>{});
                });
                startGate=start;
                try{
                    await start;
                    response=await responsePromise;
                    checkGameDestination(response,next);
                    if(!response.ok)throw responseFailure(response,'Today');
                    if(partialRankingResponse(response))throw new Error('Today values unavailable: partial ranking response.');
                    html=await response.text();
                }catch(error){
                    retry=runSignal.aborted?null:recoveryDelay(error,attempt,request?.timedOut);
                    if(retry===null)stop(error);
                    else{
                        notBefore=clock()+retry;
                        if(error.transientResponse?.status===429||error.transientResponse?.headers?.get?.('Retry-After'))cooldownUntil=Math.max(cooldownUntil,notBefore);
                    }
                    if(request&&!await request.cancelBody(response))stop(error);
                    if(runSignal.aborted)throw error;
                }
                finally{request?.close();}
                if(retry===null)break;
                }
                aborted(runSignal);
                const part=parsePersonalToday(parseHTML(html),type);
                values.set(type,part);
                options.onServerDay?.(part.date);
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
    async function loadMapExport({url,fetch,signal,timeoutMs=20000,pace},expectedPath,parse) {
        const target=new URL(url);
        continentWorld(url);
        if(target.pathname!==expectedPath || target.search || target.hash || typeof fetch!=='function' ||
            !Number.isSafeInteger(timeoutMs) || timeoutMs<=0) throw new Error('Invalid map request.');
        const attempt=()=>readMapExportAttempt(target,fetch,signal,timeoutMs,parse);
        try{return await attempt();}
        catch(error){
            if(signal?.aborted||error?.code!=='EXPORT_NETWORK')throw error;
            // Retry this file once in the same collection, through the same start gate.
            if(pace)await pace();else await pause(1000,signal);
            return attempt();
        }
    }
    async function readMapExportAttempt(target,fetch,signal,timeoutMs,parse) {
        continentAborted(signal);
        const controller=new AbortController();
        let timer,reader,stopped=false,rejectStopped,rejected;
        const stopPromise=new Promise((_,reject)=>{rejectStopped=reject;});
        const cancelBody=async body=>{
            try{await body?.cancel?.();}catch{/* Aborting the fetch may already have closed it. */}
        };
        const stop=error=>{
            if(stopped)return;
            stopped=true;controller.abort();
            if(reader&&!rejected)cancelBody(reader);
            rejectStopped(rejected||error);
        };
        const cancel=()=>stop(new Error('Map operation cancelled.'));
        signal?.addEventListener('abort',cancel,{once:true});
        timer=setTimeout(()=>stop(Object.assign(new Error('Map request timed out.'),{code:'EXPORT_NETWORK'})),timeoutMs);
        // Fetch and stream interruptions are recoverable. Keep decoding and
        // validation outside this catch because invalid UTF-8 also throws TypeError.
        const receive=async operation=>{
            try{return await operation();}
            catch(error){
                if(error?.name==='TypeError'&&!controller.signal.aborted&&!stopsCollection(error)){
                    throw Object.assign(new TypeError(error.message,{cause:error}),{code:'EXPORT_NETWORK'});
                }
                throw error;
            }
        };
        // A successful HTTP status can conceal a login or verification page.
        // Stop the whole collection before optional statistics can skip past it.
        const accessPage=()=>Object.assign(new Error('Received a page instead of game data. Check for login or verification.'),{code:'ACCESS_DENIED'});
        const read=async()=>{
            const response=await receive(()=>fetch(target.href,{credentials:'same-origin',cache:'no-store',redirect:'manual',signal:controller.signal}));
            let text='';
            try{
                continentAborted(controller.signal);
                checkGameDestination(response,target.href);
                if(requestsPaused(response)||response.status>=400)throw responseFailure(response,'Map export');
                if(response.status===200&&/html/i.test(response.headers?.get('content-type')||''))throw accessPage();
                if(!response.ok || response.status!==200 || response.headers?.get('content-range')!=null || !response.url)throw new Error('Invalid map export response.');
                const length=response.headers?.get('content-length');
                if(length && (!/^\d+$/.test(length) || Number(length)>continentMaximumBytes)) throw new Error('Map export is too large.');
                if(response.body?.getReader) {
                    reader=response.body.getReader();
                    const decoder=new TextDecoder('utf-8',{fatal:true});
                    let size=0;
                    while(true) {
                        continentAborted(controller.signal);
                        const chunk=await receive(()=>reader.read());
                        continentAborted(controller.signal);
                        if(chunk.done)break;
                        size+=chunk.value.byteLength;
                        if(size>continentMaximumBytes) throw new Error('Map export is too large.');
                        text+=decoder.decode(chunk.value,{stream:true});
                    }
                    text+=decoder.decode();
                }else text=await receive(()=>response.text());
                // Plain-text exports start with digits. Inspect mislabeled markup
                // without inserting it into a document or loading its resources.
                if(/^\s*</.test(text))throw accessPage();
            }catch(error){
                // Release rejected bodies before granting the next slot. A stalled cancellation
                // remains subject to the deadline but must not hide a server's rate limit.
                rejected=error;
                controller.abort();
                if(!stopped||!reader)await cancelBody(reader||response?.body);
                throw error;
            }finally{reader?.releaseLock?.();}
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
        async function transaction(mode,key,value,signal,startedAt) {
            const db=await open(signal);
            return new Promise((resolve,reject)=>{
                let tx,result,failure,timer,finished=false;
                const finish=error=>{
                    if(finished)return;
                    finished=true;window.clearTimeout(timer);signal?.removeEventListener('abort',cancel);db.close();
                    if(error)reject(error);else resolve(result);
                };
                const abort=error=>{
                    failure=error;
                    try{tx.abort();}
                    catch(cause){
                        // A commit can be final while its completion event is queued.
                        if(cause.name!=='InvalidStateError')finish(error);
                    }
                };
                const cancel=()=>abort(new Error('Continent cache operation cancelled.'));
                try {
                    continentAborted(signal);
                    tx=db.transaction(storeName,mode);
                    tx.oncomplete=()=>finish();
                    tx.onerror=()=>{failure=tx.error || failure;};
                    tx.onabort=()=>finish(failure || tx.error || new Error('Continent cache transaction aborted.'));
                    signal?.addEventListener('abort',cancel,{once:true});
                    timer=window.setTimeout(()=>abort(new Error('Continent cache transaction timed out.')),3000);
                    const store=tx.objectStore(storeName);
                    const request=store.get(key);
                    request.onsuccess=()=>{
                        const previous=request.result;
                        if(mode==='readonly'){result=previous;return;}
                        // The map is shared by every collection and village mode.
                        // Check and replace it in this same transaction.
                        if(previous?.world===key&&previous.schema===1&&Number.isSafeInteger(previous.loadedAt)&&
                            (startedAt!==undefined||previous.startedAt!==undefined)){
                            const prior=Number.isSafeInteger(previous.startedAt)&&previous.startedAt>0&&
                                previous.startedAt<=previous.loadedAt?previous.startedAt:previous.loadedAt;
                            if(previous.loadedAt>=value.loadedAt||prior>=(startedAt??value.loadedAt)){
                                abort(Object.assign(new Error('A newer map is already saved.'),{code:'STALE_MAP_SNAPSHOT'}));
                                return;
                            }
                        }
                        try{
                            store.put(startedAt===undefined?value:{...value,startedAt},key);
                            result=value;
                        }catch(error){abort(error);}
                    };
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
            async write(base,index,loadedAt,{signal,startedAt}={}) {
                continentAborted(signal);
                const world=continentWorld(base),{continents,players,positions}=index;
                const snapshot=snapshotFor({schema:1,world,loadedAt,continents,players,positions},world);
                if(startedAt!==undefined&&(!Number.isSafeInteger(startedAt)||startedAt<=0||startedAt>loadedAt)){
                    throw new Error('Invalid map collection start.');
                }
                return transaction('readwrite',world,snapshot,signal,startedAt);
            }
        };
    }
    // Source: src/shared/points.js
    // Public player.txt fields are ID, encoded name, tribe ID, village count, points and rank.
    // Keep names and export ranks out of the roster. OD columns are filled by player ID.
    function parsePlayerExport(text,includeRoster=false) {
        if(typeof text!=='string' || !text.length || text.length>continentMaximumBytes || /[<>\u0000]/.test(text)) throw new Error('Invalid or oversized player export.');
        const rows=text.replace(/\r\n/g,'\n').split('\n');
        if(rows[rows.length-1]==='') rows.pop();
        if(!rows.length || rows.length>continentMaximumRows) throw new Error('Invalid player export size.');
        const points=new Map(),tribeRoster=includeRoster?[]:null;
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
            tribeRoster?.push([id,tribe,Number(villages),Number(score),null,null,null,null]);
        }
        return {points,tribeRoster};
    }
    function parsePlayerPoints(text) {
        return parsePlayerExport(text).points;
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
    // Watch just a native label and its immediate replacement point. Changes inside
    // the panel, in the rankings or on the game clock do not trigger a new reading.
    function observeNativeLabel(window,panel,read) {
        let label=panel.isConnected&&read();
        if(!label||!window.MutationObserver)return ()=>{};
        let parent=label.parentNode;
        const observer=new window.MutationObserver(records=>{
            if(!panel.isConnected){observer.disconnect();return;}
            if(label.isConnected&&!records.some(record=>label.contains(record.target)))return;
            let replacement=read();
            // A replacement may first contain a loading placeholder. Follow its
            // text, but only the normal validated reader can publish a score.
            if(!replacement&&!label.isConnected){
                for(const record of records){
                    if(record.target!==parent)continue;
                    replacement=[...record.addedNodes].find(node=>node.parentNode===parent&&
                        node.nodeName===label.nodeName&&!panel.contains(node));
                    if(replacement)break;
                }
            }
            if(replacement&&label!==replacement){label=replacement;connect();}
        });
        function connect(){
            observer.disconnect();
            observer.observe(label,{subtree:true,characterData:true,childList:true});
            parent=label.parentNode;
            observer.observe(parent,{childList:true});
            observer.observe(panel.parentNode,{childList:true});
        }
        connect();
        return ()=>observer.disconnect();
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
        function attach(cell,label,date,comparison){
            const known=date&&date!=='—';
            if(!known&&!comparison)return;
            const detail=(known?date:'Date unavailable')+(comparison?' · '+comparison:'');
            const button=document.createElement('button');
            button.type='button';button.dataset.recordDate=label+' · '+detail;
            button.textContent=cell.textContent;
            button.setAttribute('aria-label',label+' '+cell.textContent+' · '+detail);
            button.style.cssText='background:none;border:0;padding:0;margin:0;color:inherit;font:inherit;text-decoration:underline dotted;text-underline-offset:3px;cursor:help;';
            button.onmouseenter=button.onfocus=button.onclick=()=>show(button);
            button.onmouseleave=button.onblur=()=>{if(target===button)hide();};
            cell.replaceChildren(button);
        }
        return {attach,hide};
    }
    // Source: src/shared/layout.js
    // Scope the parchment, red section bars and ranking styles to this panel.
    function styleRecordsPanel(document,panel) {
        // A small local grain tile over a gradient. The bars retain their
        // contrast even if the browser blocks images from data URLs.
        const grain=encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="160" height="72">
            <filter id="t" color-interpolation-filters="sRGB">
                <feTurbulence type="fractalNoise" baseFrequency=".36 .54" numOctaves="3" seed="42" stitchTiles="stitch"/>
                <feColorMatrix type="saturate" values="0"/>
                <feComponentTransfer>
                    <feFuncR type="linear" slope="3.3" intercept="-1.25"/>
                    <feFuncG type="linear" slope="2.4" intercept="-1.02"/>
                    <feFuncB type="linear" slope="1.7" intercept="-.74"/>
                </feComponentTransfer>
            </filter>
            <rect width="100%" height="100%" filter="url(#t)" opacity=".23"/>
        </svg>`);
        const style=document.createElement('style');
        style.textContent=`
#sg-combined-records {
    --sg-rule:1px solid #a1723960;
    --sg-band:linear-gradient(#36070350,transparent 11%,transparent 84%,#2606056b),
        url("data:image/svg+xml,${grain}"),linear-gradient(90deg,#661008,#901a0d 22%,#711109 64%,#8c1a0e 90%,#620c06);
    --sg-inset:inset 0 1px #facd72,inset 0 2px #ca6f34,inset 0 -1px #e9b75e,inset 0 -2px #9f4820;
    --sg-gold:#ffe7ab;
    --sg-cream:#fff3ce;
    color:#301904; line-height:1.35;
    background:linear-gradient(91deg,#f8e6bf,#f6dfad 55%,#f9e8c1);
    border:1px solid #71421e;
}
#sg-combined-records[data-widened] {
    position:relative;
    box-shadow:0 1px 5px #50331255, inset 0 0 0 1px #b58a4d;
}
#sg-combined-records [hidden] { display:none !important; }
#sg-combined-records [data-role="mast"] { container:sg-mast / inline-size; }
#sg-combined-records :is([data-role="header"],[data-role="today-heading"],[data-role="filter-row"]) {
    background:var(--sg-band); box-shadow:var(--sg-inset);
    color:var(--sg-cream); text-shadow:0 1px 1px #340702;
}
#sg-combined-records [data-role="header"] {
    display:flex; flex-wrap:wrap; align-items:center; gap:4px 9px;
    padding:4px 6px; border:1px solid #53190c;
}
#sg-combined-records :is([data-role="header"],[data-role="today-heading"],[data-role="filter-row"]) .btn {
    background:linear-gradient(#682a14,#442010 49%,#260e07 52%,#421408); border-color:#e6b35c;
    box-shadow:0 0 0 1px #38130b,inset 0 1px #ffa34c69; color:#fff4d8;
}
#sg-combined-records :is([data-role="header"],[data-role="today-heading"],[data-role="filter-row"]) .btn:enabled:hover {
    background:linear-gradient(#884722,#623016 49%,#461c0b 52%,#652811); border-color:#ffebaf;
}
#sg-combined-records .btn:disabled {
    background:linear-gradient(#817875,#575253 54%,#363233 55%,#5f5855);
    border-color:#3a261c; box-shadow:inset 0 1px #e9dddd6e; text-shadow:0 1px 1px #272020;
    color:#fff7e6; opacity:1; cursor:default;
}
#sg-combined-records [data-role="header"] h2 {
    display:flex; align-items:center; gap:6px; padding:0;
    color:#fff2ba; font:bold 1.36em/1.2 Verdana,Arial,sans-serif; text-shadow:0 1px 2px #250704;
}
#sg-combined-records [data-role="header"] h2::before {
    content:""; width:21px; height:24px;
    clip-path:polygon(0 5%,50% 0,100% 5%,94% 63%,80% 82%,50% 100%,20% 82%,6% 63%);
    background:linear-gradient(#ffdc83,#f8bb48) 4px 11px/3px 5px,
        linear-gradient(#ffdc83,#f8bb48) 9px 8px/3px 8px,
        linear-gradient(#ffdc83,#f8bb48) 14px 5px/3px 11px,
        linear-gradient(90deg,#93411d 50%,#763313 50%);
    background-repeat:no-repeat; box-shadow:inset 0 2px #6a331c; filter:brightness(1.38) saturate(.78);
}
#sg-combined-records [data-role="version"] { color:var(--sg-gold); font-size:64%; }
#sg-combined-records [data-role="signature"] { padding-left:9px; border-left:1px solid #e4a451; color:var(--sg-gold); font-size:90%; white-space:nowrap; }
#sg-combined-records [data-role="header-actions"] { display:flex; gap:4px; flex-wrap:wrap; margin-left:auto; align-items:center; }
#sg-combined-records [data-role="header-actions"] .btn { padding-inline:7px; }
#sg-combined-records [data-action="update"] { margin-left:5px !important; }
#sg-combined-records [data-role="update-status"] { order:1; flex-basis:100%; overflow-wrap:anywhere; }
#sg-combined-records [data-role="settings"] label { display:inline-flex; align-items:center; gap:4px; }
#sg-combined-records :is([data-role="coverage"],[data-role="local-storage"]) { display:flex; flex-wrap:wrap; align-items:center; gap:4px 12px; margin:6px 0; font-variant-numeric:tabular-nums; }
#sg-combined-records [data-role="coverage"] span { white-space:nowrap; }
#sg-combined-records [data-partial] { color:#8a3c11; }
#sg-combined-records [data-role="periods"] { display:grid; grid-template-columns:max-content repeat(2,minmax(0,1fr)); gap:2px 12px; padding:5px 0; border-block:var(--sg-rule); font-variant-numeric:tabular-nums; }
#sg-combined-records [data-role="periods"] > * { overflow-wrap:anywhere; }
#sg-combined-records [data-role="status-line"],
#sg-combined-records [data-role="today-heading"] { display:flex; align-items:center; gap:4px 10px; flex-wrap:wrap; }
#sg-combined-records [data-role="status-line"] { gap:4px 8px; padding:5px 6px; font-size:93%; color:#482914; }
#sg-combined-records [data-role="status-copy"] { flex:0 1 auto; overflow-wrap:anywhere; min-width:0; }
#sg-combined-records [data-role="refresh-warning"] { display:block; color:#852e0d; font-weight:bold; margin-top:3px; }
#sg-combined-records [data-role="last-refresh"] { margin-top:5px; overflow-wrap:anywhere; }
#sg-combined-records [data-role="world-refresh"] { font-weight:bold; font-variant-numeric:tabular-nums; color:#dcf4b2; margin-right:5px; }
#sg-combined-records [data-role="world-refresh"][data-state="waiting"] { color:var(--sg-gold); }
#sg-combined-records [data-role="world-refresh"][data-state="error"] { color:#fff6e2; flex-basis:100%; }
#sg-combined-records [data-role="loaded-time"] { display:none; }
#sg-combined-records [data-role="freshness"] { display:flex; flex-wrap:wrap; gap:3px 10px; margin-right:auto; border-left:var(--sg-rule); padding-left:10px; }
#sg-combined-records [data-role="status-line"] > details:first-of-type { margin-left:auto; }
#sg-combined-records [data-role="history-bar"] {
    display:flex; flex-wrap:wrap; align-items:center; gap:4px 12px;
    background:#fff3d280; padding:4px 7px; border-inline:var(--sg-rule); border-bottom:var(--sg-rule);
}
#sg-combined-records [data-role="compare-period"] { display:inline-flex; align-items:center; gap:6px; font-weight:bold; }
#sg-combined-records [data-role="history-bar"] label select { font-weight:normal; }
#sg-combined-records [data-role="comparison-meta"] {
    order:1; display:flex; flex:1 1 144px; flex-direction:column; min-width:0;
    color:#68451e; font-size:91%; font-variant-numeric:tabular-nums; overflow-wrap:anywhere;
}
#sg-combined-records [data-role="snapshot-comparison"]:empty { display:none; }
#sg-combined-records [data-age] { white-space:nowrap; font-variant-numeric:tabular-nums; }
#sg-combined-records [data-age]::before { content:""; display:inline-block; width:.6em; height:.6em; margin-right:4px; border-radius:50%; vertical-align:.05em; background:#897d6d; }
#sg-combined-records [data-age="recent"]::before { background:#467329; }
#sg-combined-records [data-age="older"]::before { background:#b5680b; }
#sg-combined-records [data-age="stale"]::before { background:#a43015; }
#sg-combined-records [data-role="today-heading"] [data-age]::before { box-shadow:0 0 0 1px #471206; }
#sg-combined-records [data-role="today-heading"] [data-age="recent"]::before { background:#b3df76; }
#sg-combined-records [data-role="today-heading"] [data-age="older"]::before { background:#ffd36c; }
#sg-combined-records [data-role="today-heading"] [data-age="stale"]::before { background:#ff9684; }
#sg-combined-records [data-role="today-heading"] [data-age="unknown"]::before { background:#e4d6c6; }
#sg-combined-records details { max-width:100%; min-width:0; }
#sg-combined-records details[open] { order:5; flex:1 0 100%; padding:4px 0; border-top:var(--sg-rule); }
#sg-combined-records summary { cursor:pointer; font-weight:bold; color:#691607; }
#sg-combined-records summary:hover { text-decoration:underline; }
#sg-combined-records [data-role="personal-today"] { container:sg-today / inline-size; min-width:0; margin-bottom:6px; border:1px solid #a66b2b; }
#sg-combined-records [data-role="today-heading"] { padding:3px 6px; }
#sg-combined-records [data-role="today-heading"] summary { color:var(--sg-cream); }
#sg-combined-records [data-role="today-heading"] details[open] { border-color:#edba6970; }
#sg-combined-records [data-role="today-heading"] details p { color:var(--sg-cream); }
#sg-combined-records [data-action="toggle-today"] {
    display:inline-flex; align-items:center; gap:0; background:none; box-shadow:none; border:0;
    text-shadow:inherit; color:var(--sg-cream); font:inherit; font-weight:bold; cursor:pointer; padding:0; min-height:23px;
}
#sg-combined-records [data-action="toggle-today"]:hover { color:white; text-decoration:underline; }
#sg-combined-records [data-action="toggle-today"]::before { margin-right:6px; content:"▸"; color:var(--sg-gold); }
#sg-combined-records [data-action="toggle-today"][aria-expanded=true]::before { content:"▾"; }
#sg-combined-records [data-role="today-total-summary"] { font-weight:bold; color:#fce799; font-size:100%; }
#sg-combined-records [data-role="today-status"] { order:1; margin-right:auto; font-size:92%; color:var(--sg-cream); overflow-wrap:anywhere; }
#sg-combined-records [data-role="today-heading"] details:not([open]) { order:2; }
#sg-combined-records [data-action="refresh-today"] { order:3; }
#sg-combined-records [data-role="today-table"] table { width:100%; table-layout:fixed; border-spacing:1px; margin:0; font-variant-numeric:tabular-nums; }
#sg-combined-records [data-role="today-table"] :is(td,th) { text-align:center; padding:3px; overflow-wrap:anywhere; }
#sg-combined-records [data-role="today-table"] th { font-size:94%; }
#sg-combined-records [data-role="today-table"] :is(td,th):first-child { text-align:left; padding-left:7px; width:17%; }
#sg-combined-records [data-role="today-table"] td { font-weight:bold; }
#sg-combined-records [data-role="today-table"] td span { font-weight:normal; color:#664521; white-space:nowrap; }
#sg-combined-records [data-role="daily-performance"] { font-variant-numeric:tabular-nums; container:sg-daily / inline-size; }
#sg-combined-records :is([data-role="daily-strip"],[data-role="daily-privacy"],[data-role="player-history-heading"]) { display:flex; flex-wrap:wrap; align-items:center; gap:4px 12px; justify-content:space-between; }
#sg-combined-records [data-role="daily-strip"] { background:#e9ca8a50; color:#482914; padding:2px 6px; }
#sg-combined-records [data-role="today-projection"] { display:flex; flex-wrap:wrap; align-items:baseline; gap:2px 12px; min-width:0; flex:1 1 16em; }
#sg-combined-records [data-role="today-projection"] strong { color:#354e22; }
#sg-combined-records button:is([data-action="daily-history"],[data-action="player-history"]) { font:inherit; font-weight:bold; background:none; box-shadow:none; border:0; padding:1px; color:#673d15; cursor:pointer; }
#sg-combined-records button[data-action="daily-history"]::before { content:"▸ "; }
#sg-combined-records button[data-action="daily-history"][aria-expanded="true"]::before { content:"▾ "; }
#sg-combined-records button[data-action="daily-history"]:hover { text-decoration:underline; }
#sg-combined-records #sg-daily-history { padding:5px 0; color:#60411f; border-bottom:var(--sg-rule); }
#sg-combined-records #sg-daily-history table { margin:2px 0; width:100%; table-layout:fixed; border-spacing:1px; }
#sg-combined-records #sg-daily-history :is(th,td) { text-align:right; padding:3px 6px; overflow-wrap:anywhere; }
#sg-combined-records #sg-daily-history th:first-child { text-align:left; }
#sg-combined-records #sg-daily-history tbody th { background:#f0d8a7; }
#sg-combined-records #sg-daily-history [data-sign="gain"] { color:#236124; }
#sg-combined-records #sg-daily-history [data-sign="loss"] { color:#982d21; }
#sg-combined-records #sg-daily-history details { margin:4px 0; }
#sg-combined-records [data-role="daily-privacy"] span { flex:1 1 22em; font-size:93%; }
#sg-combined-records :is([data-role="player-tools"],[data-role="player-toolbar"]) { display:contents; }
#sg-combined-records [data-role="player-toolbar"] label { display:inline-flex; align-items:center; gap:6px; font-weight:bold; }
#sg-combined-records [data-role="gains-status"] { color:#60411f; }
#sg-combined-records [data-role="gains-status"]:empty { display:none; }
#sg-combined-records [data-action="compare-players"] { order:4; }
#sg-combined-records [data-role="compare-selection"] { display:flex; align-items:center; flex-wrap:wrap; gap:4px 8px; padding:5px 6px; }
#sg-combined-records :is([data-role="compare-selection"],[data-role="player-comparison-body"]) { order:8; flex:1 0 100%; min-width:0; box-sizing:border-box; }
#sg-combined-records [data-role="tribe-view"] { display:flex; border-inline:var(--sg-rule); flex-wrap:wrap; align-items:center; gap:4px 12px; padding:4px 6px; background:#fff3ce85; border-block:var(--sg-rule); }
#sg-combined-records [data-role="tribe-view"] [role=group] { display:flex; border:1px solid #ac8453; border-radius:3px; overflow:hidden; }
#sg-combined-records [data-role="tribe-view"] button { border:0; border-radius:0; font:inherit; font-weight:bold; padding:4px 10px; cursor:pointer; color:#673d15; background:#f9edcf; }
#sg-combined-records [data-role="tribe-view"] button[aria-pressed=true] { background:#795023; color:#fff9de; }
#sg-combined-records [data-role="tribe-view"] button[aria-pressed=false]:hover { background:#f5cd86; }
#sg-combined-records [data-role="tribe-status"] { color:#704824; font-size:93%; margin-right:auto; }
#sg-combined-records table[data-tribes] td > small { display:block; white-space:nowrap; color:#704824; font-weight:normal; }
#sg-combined-records table[data-tribes] [data-sign=gain] { color:#236124; }
#sg-combined-records table[data-tribes] [data-sign=loss] { color:#982d21; }
#sg-combined-records table[data-tribes] small span + span { margin-left:3px; }
#sg-combined-records table[data-tribes] [data-role=tribe-points] { font-weight:bold; }
#sg-combined-records [data-action=tribe-breakdown] { vertical-align:middle; width:20px; height:21px; cursor:pointer; margin:0 0 0 2px; padding:0; border:0; box-shadow:none; text-shadow:none; background:none; color:#794513; font:14px/1 Arial,sans-serif; }
#sg-combined-records [data-action=tribe-breakdown]::before { content:"▸"; }
#sg-combined-records [data-action=tribe-breakdown][aria-expanded=true]::before { content:"▾"; }
#sg-combined-records [data-action=tribe-breakdown]:is(:hover,:focus-visible,[aria-expanded=true]) { color:#fff8df; background:#795023; }
#sg-combined-records table[data-tribes] tr[data-role=tribe-breakdown] { display:table-row; }
#sg-combined-records table[data-tribes] tr[data-role=tribe-breakdown] > td:first-child { text-align:left; padding:7px 10px; background:#fff6e2; color:#593a1d; font-weight:normal; border-block:1px solid #ba914d; }
#sg-combined-records table[data-fit=stack] tr[data-role=tribe-breakdown] { display:block; }
#sg-combined-records table[data-fit=stack] tr[data-role=tribe-breakdown] > td:first-child { display:block; }
#sg-combined-records table[data-fit=stack] tr[data-role=tribe-breakdown] > td::before { display:none; }
#sg-combined-records .sg-breakdown-heading { display:flex; align-items:center; justify-content:space-between; gap:8px; }
#sg-combined-records .sg-movement { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:4px 12px; margin:4px 0; }
#sg-combined-records .sg-movement > div { display:flex; flex-wrap:wrap; gap:3px 8px; align-items:baseline; overflow-wrap:anywhere; }
#sg-combined-records .sg-movement strong { white-space:nowrap; }
#sg-combined-records [data-role=tribe-joined] strong { color:#236124; }
#sg-combined-records [data-role=tribe-left] strong { color:#982d21; }
#sg-combined-records .sg-tribe-metrics { margin:6px 0; }
#sg-combined-records .sg-tribe-metrics > div { display:grid; grid-template-columns:.75fr repeat(6,minmax(0,1fr)); gap:3px; padding:3px 6px; align-items:end; overflow-wrap:anywhere; }
#sg-combined-records .sg-tribe-metrics > div:nth-child(odd) { background:#efdbb4; }
#sg-combined-records .sg-tribe-metrics > div > span { text-align:right; }
#sg-combined-records .sg-tribe-metrics small { display:none; color:#71451c; font-weight:bold; }
#sg-combined-records .sg-tribe-metrics > div:first-child small { display:block; }
@container sg-filters (max-width:740px) {
    #sg-combined-records .sg-movement { grid-template-columns:minmax(0,1fr); }
    #sg-combined-records .sg-tribe-metrics > div { grid-template-columns:repeat(3,minmax(0,1fr)); padding:5px; }
    #sg-combined-records .sg-tribe-metrics > div > strong { grid-column:1/-1; }
    #sg-combined-records .sg-tribe-metrics > div > span { text-align:left; }
    #sg-combined-records .sg-tribe-metrics small { display:block; }
    #sg-combined-records [data-role="tribe-status"] { order:3; flex-basis:100%; }
    #sg-combined-records [data-role="tribe-view"] details { margin-left:auto; }
}
#sg-combined-records [data-role="favorites-info"] { order:3; margin-left:auto; padding:2px; color:#634925; cursor:pointer; font:inherit; border:0; background:none; box-shadow:none; text-shadow:none; }
#sg-combined-records [data-role="favorites-info"]:is(:hover,[aria-pressed=true]) { text-decoration:underline; text-underline-offset:2px; }
#sg-combined-records [data-role="favorites-info"]::before { content:"★ "; color:#905307; }
#sg-combined-records [data-role="compare-selection"] { background:#e9c58560; border-top:var(--sg-rule); }
#sg-combined-records [data-role="compare-chips"] { display:flex; flex:1 1 200px; flex-wrap:wrap; align-items:center; gap:4px; min-width:0; color:#664521; }
#sg-combined-records [data-action="remove-player"].btn { max-width:100%; overflow-wrap:anywhere; white-space:normal; background:#fff7e2; color:#5f3914; border:1px solid #ba914d; box-shadow:none; text-shadow:none; }
#sg-combined-records [data-action="remove-player"].btn:hover { background:#f7d8a1; }
#sg-combined-records [data-role="player-comparison-body"] { padding:7px; background:#f8eaca; border-top:var(--sg-rule); }
#sg-combined-records table[data-role="ranking-table"] td.sg-player-rank:first-child { position:relative; padding-left:22px; }
#sg-combined-records table[data-role="ranking-table"] td.sg-player-rank.sg-comparing { padding-left:40px; }
#sg-combined-records .sg-player-rank > :is([data-action="favorite"],[data-field="compare-player"]) { position:absolute; top:50%; transform:translateY(-50%); }
#sg-combined-records .sg-player-rank [data-field="compare-player"] { left:23px; width:13px; height:13px; }
#sg-combined-records .sg-resource strong span { font-weight:normal; color:#634220; }
#sg-combined-records .sg-resource [data-record-date] { text-decoration-color:#a87740 !important; }
#sg-combined-records small[data-unchanged] {
    position:absolute; width:1px; height:1px; overflow:hidden; padding:0; clip-path:inset(50%); white-space:nowrap;
}
#sg-combined-records small[data-gain]:not([data-unchanged]) { font-weight:bold !important; background:#ffe5a1; padding-inline:2px; }
#sg-combined-records .sg-player > :is(a,span) { display:inline-block; vertical-align:middle; }
#sg-combined-records button[data-action="favorite"] { display:inline-grid; place-items:center; vertical-align:middle; left:1px; width:19px; height:19px; margin:0; border:0; padding:0; background:none; box-shadow:none; color:#82633b; text-shadow:none; cursor:pointer; font:16px/1 Arial,sans-serif; }
#sg-combined-records button[data-action="favorite"]::before { content:"☆"; }
#sg-combined-records button[data-action="favorite"][aria-pressed=true]::before { content:"★"; color:#b66808; }
#sg-combined-records button[data-action="favorite"]:is(:hover,:focus-visible) { background:#f6cb80; }
@container sg-filters (max-width: 580px) {
    #sg-combined-records [data-role="player-toolbar"] label { flex:1 1 100%; }
    #sg-combined-records [data-field="gains"] { flex:1; min-width:0; }
    #sg-combined-records [data-role="favorites-info"] { margin-left:0; margin-right:auto; }
    #sg-combined-records [data-role="compare-selection"] { display:grid; grid-template-columns:1fr repeat(3,auto); gap:5px; }
    #sg-combined-records [data-role="compare-chips"] { grid-row:1; grid-column:1/-1; }
    #sg-combined-records [data-action="show-comparison"] { grid-column:4; }
}
#sg-combined-records button[data-action="player-history"] { vertical-align:middle; width:18px; height:18px; margin:0 2px 0 0; border-radius:2px; }
#sg-combined-records button[data-action="player-history"] svg { width:100%; height:100%; display:block; }
#sg-combined-records button[data-action="player-history"]:is(:hover,:focus-visible,[aria-expanded="true"]) { color:#fff9de; background:#664019; }
#sg-combined-records [data-role="player-history"] > td:first-child { background:#f8eaca; padding:6px 9px; text-align:left; border-block:1px solid #ba914d; }
#sg-combined-records [data-role="player-history-heading"] { margin-bottom:5px; overflow-wrap:anywhere; }
#sg-combined-records table[data-fit="stack"] > tbody > tr[data-role="player-history"] { display:block; }
#sg-combined-records table[data-fit="stack"] > tbody > tr[data-role="player-history"] > td { display:block; }
#sg-combined-records table[data-fit="stack"] > tbody > tr[data-role="player-history"] > td::before { display:none; }
#sg-combined-records [data-role="actions"] { min-width:0; }
#sg-combined-records [data-role="filters"] { container:sg-filters / inline-size; min-width:0; }
#sg-combined-records [data-role="filter-row"] { padding:4px 7px; grid-template-columns:211px minmax(188px,1.25fr) minmax(153px,1fr) minmax(272px,1.42fr); border:1px solid #53190c; }
#sg-combined-records [data-role="filter-row"] > * { min-width:0; }
#sg-combined-records [data-player-filters] { grid-template-columns:minmax(155px,1fr) minmax(183px,1.22fr) minmax(150px,1fr) minmax(244px,1.5fr) minmax(134px,max-content); }
#sg-combined-records [data-role="minimum-points-filter"] label { cursor:pointer; }
#sg-combined-records [data-role="filter-row"] :is(label,strong) { color:var(--sg-cream); }
#sg-combined-records [data-role="view-label"] > span { font-weight:bold; color:var(--sg-cream); margin-right:4px; }
#sg-combined-records [data-role="tribe-stats"] { display:contents; }
#sg-combined-records [data-role="tribe-stats"] > span { display:flex; align-items:center; gap:7px; min-height:23px; }
#sg-combined-records [data-role="distance-filter"] { justify-content:flex-end; }
#sg-combined-records [data-action="self"] { min-width:6.5em; }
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
#sg-combined-records [data-role="filter-row"] :is(select,input:not([type="checkbox"])) {
    color:#412006; text-shadow:none; background-color:#fff1cf; border-color:#481c0a; box-shadow:0 0 0 1px #edba694d;
}
#sg-combined-records [data-role="filter-row"] :is(input,select):disabled { opacity:.85; }
#sg-combined-records :focus-visible { outline:2px solid #7e4c15; outline-offset:1px; }
#sg-combined-records :is([data-role="header"],[data-role="today-heading"],[data-role="filter-row"]) :focus-visible {
    outline-color:#ffdf85;
}
#sg-combined-records th button:is([data-sort],[data-filter]):focus-visible { outline-color:#ffdf85; outline-offset:-2px; }
#sg-combined-records [data-role="tools"] { display:flex; flex-wrap:wrap; align-items:center; gap:4px 10px; min-width:0; margin-top:5px; }
#sg-combined-records [data-role="search-row"] { flex:1 1 310px; }
#sg-combined-records [data-role="search-form"] { flex:1 1 188px; min-width:0; }
#sg-combined-records [data-role="search-form"] label { flex:1 1 90px; position:relative; }
#sg-combined-records [data-field="search"] { flex:1; min-width:48px; }
#sg-combined-records [data-role="pagination"] { flex:0 1 auto; margin-left:auto; }
#sg-combined-records [data-role="pagination"] :is(form,label) { white-space:nowrap; }
#sg-combined-records [data-role="page-error"]:empty { display:none; }
#sg-combined-records [data-role="ranking-scroll"] { flex:1 0 100%; min-width:0; }
#sg-combined-records [data-role="ranking-table"] { border-spacing:1px; font-variant-numeric:tabular-nums; background:#ddbd82; }
/* Direct cells only. Charts, expanded details and game-specific name colors keep their own styles. */
#sg-combined-records [data-role="ranking-table"] > thead > tr > th {
    color:#fff6d8; background:linear-gradient(#971d11,#721108 51%,#670e08 52%,#771810);
    text-shadow:0 1px 1px #330000; box-shadow:inset 0 1px #b85c32,inset 0 -1px #9e4f21; border-color:#4f1003;
}
#sg-combined-records [data-role="ranking-table"] > tbody > tr:not([data-role]) > td { background:#fff4db; }
#sg-combined-records [data-role="ranking-table"] > tbody > tr:not([data-role]):nth-child(even) > td { background:#f6e2b9; }
#sg-combined-records [data-role="ranking-table"] > tbody > tr.lit2:not([data-role]) > td { background:#f1d29a; }
#sg-combined-records [data-role="ranking-table"] > tbody > tr.lit:not([data-role]) > td { background:#ffe5a7; }
#sg-combined-records [data-role="ranking-table"] > tbody > tr.lit > td:first-child { box-shadow:inset 3px 0 #8e2311; }
#sg-combined-records td.sg-name > a:is(:not([class]),[class=""]):not(:hover) { color:#651909; }
#sg-combined-records [data-role="ranking-table"] :is(th,td) { padding:3px 4px; vertical-align:middle; }
#sg-combined-records [data-role="ranking-table"] th { position:relative; height:2.4em; text-align:left; line-height:1.18; }
#sg-combined-records th button:is([data-sort],[data-filter]) { border:none; margin:0; border-radius:0; font:inherit; color:inherit; cursor:pointer; background:none; box-shadow:none; text-shadow:none; }
#sg-combined-records th button[data-sort] { display:block; width:100%; text-align:inherit; padding:0 12px 0 0; min-height:2.4em; white-space:normal; }
#sg-combined-records th button[data-filter] { display:grid; place-items:center; position:absolute; inset:0 0 0 auto; width:15px; padding:0; opacity:.9; color:#ffdd92; }
#sg-combined-records th button[data-filter]::after { content:""; width:9px; height:9px; background:currentColor; clip-path:polygon(0 0,100% 0,63% 46%,63% 80%,37% 100%,37% 46%); }
#sg-combined-records th button[data-sort]:hover { color:#fff; text-decoration:underline; }
#sg-combined-records th button[data-filter]:is(:hover,:focus-visible,[aria-expanded="true"]),#sg-combined-records th[data-filtered] button[data-filter] { background:#ffdb82; opacity:1; color:#481000; }
#sg-combined-records [data-role="ranking-table"] > thead > tr > th[aria-sort] { background:#56100b; box-shadow:inset 0 -2px #ffd06a; }
#sg-combined-records [data-role="ranking-table"] > thead > tr > th[data-gains] { background:#492108; color:#ffdf88; }
#sg-combined-records th[aria-sort]::after { content:""; pointer-events:none; position:absolute; bottom:2px; left:calc(50% - 5px); border-inline:4px solid transparent; border-bottom:4px solid #ffd06a; }
#sg-combined-records th[aria-sort="descending"]::after { border-top:4px solid #ffd06a; border-bottom:0; }
#sg-combined-records [data-role="column-filter"] { position:fixed; z-index:100001; padding:10px; background:#fff0cd; color:#432b13; border:1px solid #92632f; border-radius:3px; box-shadow:0 3px 12px #35220840; box-sizing:border-box; width:min(278px,95vw); max-height:93vh; overflow:auto; }
#sg-combined-records [data-role="column-filter"] div { display:flex; align-items:center; gap:6px; margin-top:7px; }
#sg-combined-records [data-role="column-filter"] label { flex:1; min-width:0; }
#sg-combined-records [data-role="column-filter"] input { display:block; width:100%; margin-top:3px; }
#sg-combined-records [data-role="column-filter"] [role="alert"] { color:#9a2605; }
#sg-combined-records [data-role="column-filter"] button:last-child { margin-left:auto; }
#sg-combined-records [data-role="ranking-table"][data-distance] :is(th,td) { padding-inline:3px; }
#sg-combined-records [data-role="ranking-table"] :is(.sg-numeric,td:not(.sg-name)) { text-align:right; }
#sg-combined-records [data-role="ranking-table"] .sg-name { min-width:4em; white-space:nowrap; }
#sg-combined-records [data-role="ranking-table"] td:nth-child(3).sg-name { min-width:7.6em; }
#sg-combined-records [data-role="ranking-table"] [data-record-date] { line-height:1.35; text-underline-offset:2px; }
/* Let the table report its natural width without stretching the native column. */
#sg-combined-records [data-role="ranking-scroll"] { container-type:inline-size; }
#sg-combined-records table[data-fit] :is(th,td) { padding-inline:2px; }
#sg-combined-records table[data-fit] .sg-resource, #sg-combined-records table[data-fit] .sg-resource [data-record-date] { white-space:normal !important; }
#sg-combined-records table[data-fit] td.sg-name { min-width:3.3em; }
#sg-combined-records table[data-fit] td.sg-name:nth-child(3) { min-width:7em; }
#sg-combined-records table[data-fit="tight"] { font-size:92%; }
#sg-combined-records table[data-fit="tight"] :is(th,td) { padding-inline:1px; }
#sg-combined-records table[data-fit="stack"] { display:block; }
#sg-combined-records [data-role="stack-controls"] { width:100%; text-align:left; height:38px; border:var(--sg-rule); background:#e9c585; color:#442700; padding-inline:8px; cursor:pointer; font:inherit; font-weight:bold; }
#sg-combined-records [data-role="stack-controls"]::before { content:"▸ "; }
#sg-combined-records [data-role="stack-controls"][aria-expanded="true"]::before { content:"▾ "; }
#sg-combined-records table[data-fit="stack"] :is(thead,tbody) { display:block; }
#sg-combined-records table[data-fit="stack"] tr { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(99px,100%),1fr)); gap:1px; border-bottom:2px solid #ba914d; }
#sg-combined-records table[data-fit="stack"] :is(td,th):nth-child(n) { box-sizing:border-box; width:auto; min-width:0; max-width:none; height:auto; padding:4px; white-space:normal !important; overflow-wrap:anywhere; }
/* In the stacked layout the name gets the rest of the rank line. */
#sg-combined-records table[data-fit="stack"] > tbody > tr > td:first-child { order:-2; }
#sg-combined-records table[data-fit="stack"] > tbody > tr > td.sg-name:is(:nth-child(2),:nth-child(3)) {
    order:-1; grid-column:2/-1; white-space:nowrap !important;
}
#sg-combined-records table[data-fit="stack"] td.sg-name > :is(a,span) {
    display:inline-block; max-width:100%; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; vertical-align:middle;
}
#sg-combined-records table[data-fit="stack"] td.sg-player > :is(a,span),
#sg-combined-records table[data-fit="stack"][data-tribes] td.sg-name > a { max-width:calc(100% - 22px); }
@container (max-width: 339px) {
    #sg-combined-records table[data-fit="stack"] > tbody > tr > td.sg-name:is(:nth-child(2),:nth-child(3)) {
        order:-3; grid-column:1/-1;
    }
}
#sg-combined-records table[data-fit="stack"] td::before { display:block; content:attr(data-caption); color:#72512e; font-weight:normal; font-size:.88em; text-decoration:none; }
#sg-combined-records table[data-fit="stack"] td small { white-space:normal !important; }
#sg-combined-records table[data-fit="stack"] th button[data-filter] { width:20px; }
#sg-combined-records table[data-fit="stack"] th button[data-sort] { padding-right:19px; }
@container sg-mast (max-width: 860px) {
    #sg-combined-records [data-role="signature"] { border:0; padding:0; }
    #sg-combined-records [data-role="header"] { gap:3px 7px; }
    #sg-combined-records [data-role="header"] h2 { font-size:1.2em; }
    #sg-combined-records [data-role="header-actions"] .btn { padding-inline:4px; }
}
@container sg-mast (max-width: 760px) {
    #sg-combined-records [data-role="header-actions"] { flex:1 0 100%; max-width:100%; }
    #sg-combined-records [data-role="world-refresh"] { margin-right:auto; }
    #sg-combined-records [data-role="signature"] { margin-left:auto; }
    #sg-combined-records [data-role="status-line"] > details:first-of-type { margin-left:0; }
    #sg-combined-records [data-role="status-line"] { justify-content:space-between; }
    #sg-combined-records [data-role="freshness"] { padding-left:0; border:0; margin:0; }
}
@container sg-mast (max-width: 495px) {
    #sg-combined-records [data-role="header"] { justify-content:space-between; }
    #sg-combined-records [data-role="header"] h2 { font-size:1.12em; }
    #sg-combined-records [data-role="header-actions"] { display:contents; }
    #sg-combined-records [data-role="signature"] { order:1; margin-left:0; }
    #sg-combined-records [data-role="world-refresh"] { order:1; margin:0 0 0 auto; }
    #sg-combined-records [data-role="header"] .btn { order:3; flex:auto; margin:0 !important; }
    #sg-combined-records [data-role="header"]::before { content:""; order:0; flex-basis:100%; height:0; }
    #sg-combined-records [data-role="header"]::after { content:""; order:2; flex-basis:100%; height:0; }
    #sg-combined-records [data-role="header"] h2 { order:-1; }
    #sg-combined-records [data-role="freshness"] { flex:0 1 auto; }
}
@container sg-filters (min-width: 866px) {
    #sg-combined-records [data-role="compare-period"] { width:211px; justify-content:space-between; }
    #sg-combined-records [data-role="compare-period"] select { min-width:0; width:149px; }
}
@container sg-filters (min-width: 985px) {
    #sg-combined-records [data-player-filters] { grid-template-columns:211px minmax(188px,1.25fr) minmax(153px,1fr) minmax(247px,1.6fr) minmax(134px,max-content); }
}
@container sg-filters (min-width: 601px) and (max-width: 930px) {
    #sg-combined-records [data-role="filter-row"][data-player-filters] { grid-template-columns:repeat(6,minmax(0,1fr)); }
    #sg-combined-records [data-player-filters] > * { grid-column:span 2; }
    #sg-combined-records [data-player-filters] > :is([data-role="distance-filter"],[data-role="minimum-points-filter"]) { grid-column:span 3; }
}
@container sg-filters (max-width: 865px) {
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
    #sg-combined-records [data-role="search-row"] .btn { flex-shrink:0; }
    #sg-combined-records [data-role="pagination"] button span { display:none; }
    #sg-combined-records [data-role="pagination"] button { min-width:25px; }
    #sg-combined-records [data-action="previous"]::before { content:"‹"; font-size:15px; }
    #sg-combined-records [data-action="next"]::before { content:"›"; font-size:15px; }
}
#sg-combined-records details[data-role="column-picker"] { display:contents; }
#sg-combined-records [data-role="column-picker"]::details-content { display:contents; }
#sg-combined-records [data-role="column-picker"]:not([open]) > [data-role="column-options"] { display:none; }
#sg-combined-records [data-role="column-picker"] > summary {
    order:5; display:inline-flex; align-items:center; gap:5px; list-style:none; white-space:nowrap;
    padding:3px 6px; color:#5d360f; background:linear-gradient(#fff5d9,#ebcb90);
    border:1px solid #a87a40; border-radius:3px; box-shadow:inset 0 1px #fff9e6; line-height:1.25;
}
#sg-combined-records [data-role="column-picker"] > summary::-webkit-details-marker { display:none; }
#sg-combined-records [data-role="column-picker"] > summary::before {
    content:""; width:11px; height:10px; border:1px solid currentColor;
    background:linear-gradient(currentColor,currentColor) top/100% 2px no-repeat,
        repeating-linear-gradient(to right,transparent 0 3px,currentColor 3px 4px);
}
#sg-combined-records [data-role="column-picker"] > summary span { font-size:90%; font-weight:normal; font-variant-numeric:tabular-nums; }
#sg-combined-records [data-role="column-picker"] > summary:is(:hover,:focus-visible),
#sg-combined-records [data-role="column-picker"][open] > summary { color:#fff9de; background:#795023; box-shadow:none; }
#sg-combined-records [data-role="column-options"] {
    flex:1 0 100%; box-sizing:border-box; order:7; padding:6px; margin:0;
    border-block:var(--sg-rule); background:#fff5d7; color:#503312;
}
#sg-combined-records [data-role="column-checks"] { display:grid; gap:3px 8px; grid-template-columns:repeat(auto-fit,minmax(min(150px,100%),1fr)); }
#sg-combined-records [data-role="column-checks"] label { display:flex; gap:6px; align-items:center; min-height:23px; cursor:pointer; padding:0 3px; }
#sg-combined-records [data-role="column-checks"] label:hover { background:#f1dbac; }
#sg-combined-records [data-role="column-checks"] label:has(:disabled) { color:#897352; cursor:default; }
#sg-combined-records [data-role="column-footer"] { display:flex; flex-wrap:wrap; gap:5px; align-items:center; margin-top:5px; border-top:var(--sg-rule); padding-top:5px; }
#sg-combined-records [data-role="column-footer"] span { flex:1 1 200px; color:#71451c; font-size:92%; }
@container sg-filters (max-width: 965px) {
    #sg-combined-records [data-role="history-bar"] { gap:4px 8px; }
    #sg-combined-records [data-role="comparison-meta"] { order:6; flex-basis:100%; flex-direction:row; justify-content:space-between; gap:0 12px; flex-wrap:wrap; }
    #sg-combined-records [data-role="comparison-meta"]:not(:has(span:not(:empty))) { display:none; }
}
@container sg-filters (max-width: 775px) {
    #sg-combined-records [data-role="compare-period"],
    #sg-combined-records [data-role="player-toolbar"] label { flex:1 1 45%; }
    #sg-combined-records [data-role="compare-period"] select { flex:1; min-width:0; }
    #sg-combined-records [data-role="favorites-info"] { margin-left:0; margin-right:auto; }
    #sg-combined-records [data-field="gains"] { flex:1; min-width:0; }
}
@container sg-filters (max-width: 580px) {
    #sg-combined-records [data-role="compare-period"],
    #sg-combined-records [data-role="player-toolbar"] label { display:grid; grid-template-columns:104px minmax(0,1fr); gap:4px; flex-basis:100%; }
    #sg-combined-records [data-role="history-bar"] select { width:100%; }
    #sg-combined-records [data-role="column-checks"] { grid-template-columns:repeat(2,minmax(0,1fr)); }
}
@container sg-filters (max-width: 350px) {
    #sg-combined-records [data-role="column-picker"] > summary span { display:none; }
    #sg-combined-records [data-role="column-picker"] > summary { padding-inline:4px; }
    #sg-combined-records [data-role="history-bar"] { column-gap:4px; }
    #sg-combined-records [data-role="search-row"] { gap:4px !important; }
    #sg-combined-records [data-action="self"] { width:auto; min-width:0; padding-inline:4px; }
    #sg-combined-records [data-role="search-form"] { flex-basis:155px; }
    #sg-combined-records [data-role="search-results"] { display:none; }
    #sg-combined-records [data-field="search"] { padding-right:4px !important; }
    #sg-combined-records [data-role="search-form"] label { flex-basis:100px; }
}
@container sg-daily (max-width: 630px) {
    #sg-combined-records #sg-daily-history table { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:1px; }
    #sg-combined-records #sg-daily-history :is(thead,tbody,tr) { display:contents; }
    #sg-combined-records #sg-daily-history :is(th,td) { text-align:center; padding:3px 1px; }
    #sg-combined-records #sg-daily-history thead th:first-child { display:none; }
    #sg-combined-records #sg-daily-history tbody th:first-child { grid-column:1/-1; padding-left:6px; }
}
@container sg-today (max-width: 575px) {
    #sg-combined-records [data-role="today-heading"] { justify-content:space-between; }
    #sg-combined-records [data-action="refresh-today"] { order:0; }
    #sg-combined-records [data-role="today-status"] { order:0; }
    #sg-combined-records [data-role="today-label-tail"] { display:none; }
    #sg-combined-records [data-role="today-table"] table { display:grid; grid-template-columns:45% 55%; grid-auto-flow:column; grid-template-rows:repeat(5,auto); }
    #sg-combined-records [data-role="today-table"] :is(thead,tbody,tr) { display:contents; }
    #sg-combined-records [data-role="today-table"] tr :is(td,th):nth-child(n) { width:auto; padding:3px 7px; text-align:left; }
    #sg-combined-records [data-role="today-table"] th { grid-column:1; }
    #sg-combined-records [data-role="today-table"] td { grid-column:2; }
}
`;
        panel.append(style);
    }

    // Widen only our own panel. Negative margins keep its footprint in the
    // native game column unchanged, including when that column is a table cell.
    function fitRankingTable(window,panel) {
        let current,width,labels,toggle,expanded=false,viewport;
        let left=0,right=0,preferred=0;
        function setMargins(before,after){
            if(left===before&&right===after)return;
            left=before;right=after;
            const extra=left+right;
            panel.style.marginLeft=-left+'px';panel.style.marginRight=-right+'px';
            panel.style.width=extra?'calc(100% + '+extra+'px)':'100%';
            panel.toggleAttribute('data-widened',extra>0);
        }
        function widen(wrapper){
            if(!viewport)return;
            if(panel.style.maxWidth)panel.style.maxWidth='';
            const rect=panel.getBoundingClientRect();
            if(!rect.width)return;
            const start=rect.left+left,end=rect.right-right;
            // A fixed-width game layout can itself extend past a zoomed
            // viewport. Keep our table accessible from the start of the page.
            const room=Math.floor(viewport-start-window.scrollX);
            if(room>=240&&room<end-start){
                setMargins(0,0);
                panel.style.maxWidth=(room-8)+'px';
                return;
            }
            // Keep the widest page seen so far to avoid moving the toolbar
            // when paging, filtering or switching to the shorter tribe table.
            const missing=wrapper.scrollWidth-wrapper.clientWidth;
            // Leave room for an extra digit and comparison controls, so a
            // slightly wider score does not shift the panel on every page.
            if(missing>0)preferred=Math.max(preferred,Math.ceil(rect.width+missing)+48);
            if(!preferred||(!left&&!right&&viewport<=end-start+20))return;
            let min=10,max=viewport-10;
            for(let child=panel,host=child.parentElement;host&&host!==window.document.body;child=host,host=host.parentElement){
                // Do not grow through a clipping or scrolling container.
                if(window.getComputedStyle(host).overflowX!=='visible'){
                    const edge=host.getBoundingClientRect().left+host.clientLeft;
                    min=Math.max(min,edge);max=Math.min(max,edge+host.clientWidth);
                }
                // Respect navigation alongside the ranking, even when the
                // rest of the enclosing layout has room to spare.
                for(const sibling of host.children){
                    if(sibling===child)continue;
                    const box=sibling.getBoundingClientRect();
                    // Narrow decorative borders are part of the game frame.
                    if(box.width<32||!box.height||box.top>=rect.bottom||box.bottom<=rect.top)continue;
                    if(box.right<=start)min=Math.max(min,box.right+4);
                    if(box.left>=end)max=Math.min(max,box.left-4);
                }
            }
            const before=Math.max(0,Math.floor(start-min)),after=Math.max(0,Math.floor(max-end));
            const extra=Math.min(before+after,Math.max(0,Math.ceil(preferred-(end-start))));
            const offset=Math.min(before,Math.max(Math.floor(extra/2),extra-after));
            setMargins(offset,extra-offset);
        }
        function labelRows(){
            for(const row of current.tBodies[0].rows){
                if(row.dataset.role==='player-history'||row.dataset.role==='tribe-breakdown')continue;
                for(let i=0;i<row.cells.length;i++)row.cells[i].dataset.caption=labels[i][1];
            }
        }
        function fit(){
            if(!current?.isConnected)return;
            const wrapper=current.parentElement;
            const available=window.document.documentElement.clientWidth;
            if(!wrapper.clientWidth||width===wrapper.clientWidth&&viewport===available)return;
            viewport=available;
            toggle.hidden=true;current.tHead.hidden=false;
            current.removeAttribute('data-fit');
            widen(wrapper);
            width=wrapper.clientWidth;
            if(width>=640){
                if(wrapper.scrollWidth>width)current.dataset.fit='compact';
                if(wrapper.scrollWidth>width)current.dataset.fit='tight';
            }
            if(width<640||wrapper.scrollWidth>width){
                toggle.hidden=false;current.tHead.hidden=!expanded;
                toggle.setAttribute('aria-expanded',String(expanded));
                current.dataset.fit='stack';
                labelRows();
            }
        }
        const observer=window.ResizeObserver&&new window.ResizeObserver(fit);
        return {
            measure(table,headers,button){
                observer?.disconnect();
                current=table;width=0;labels=headers;toggle=button;
                toggle.onclick=()=>{
                    expanded=!expanded;current.tHead.hidden=!expanded;
                    toggle.setAttribute('aria-expanded',String(expanded));
                };
                fit();
                observer?.observe(table.parentElement);
                // The native column can be fixed-width while the window resizes.
                observer?.observe(window.document.documentElement);
            },
            refit(){width=0;fit();},
            rowsChanged(){
                if(!current?.isConnected)return;
                const wrapper=current.parentElement;
                if(current.dataset.fit==='stack'&&wrapper.clientWidth<640){labelRows();return;}
                // New rows can require less space as well as more.
                // A fixed-width game column may also have gained a sidebar.
                if(preferred||current.dataset.fit||wrapper.scrollWidth>width){width=0;fit();}
            },
            close(){observer?.disconnect();current=null;toggle=null;}
        };
    }
    // Source: src/shared/sort.js
    const rankingSortKeys=new Set(['rank','points','name','tribe','distance','total','loot','villages','scavenge','oda','odd','ods','odTotal','members','stable','average','owned']);
    const rankingNames=new Intl.Collator('en',{numeric:true,sensitivity:'accent'});
    function defaultSortDirection(key) {
        return ['rank','name','tribe','distance'].includes(key) ? 'asc' : 'desc';
    }
    function rankingValue(row,key) {
        if(row.pending?.[key]) return null;
        const value=key==='tribe'?row.tribe?.name:row[key];
        if(key==='name'||key==='tribe') return typeof value==='string'?value.trim()||null:null;
        if(key==='distance') return Number.isFinite(value) && value>=0 ? value : null;
        if(key==='stable'||key==='average')return Number.isFinite(value)?value:null;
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
        const views={players:initial(),tribes:initial(),performance:initial(),favorites:initial()};
        let closeMenu=()=>{};
        function prepare(view,byDistance,includeVillages) {
            closeMenu();
            const state=views[view];
            if(view!=='tribes'&&Boolean(state.distanceMode)!==byDistance){
                state.distanceMode=byDistance;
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
        function filterRows(rows,filters) {
            for(const [key,filter] of filters){
                rows=rows.filter(row=>{
                    const value=rankingValue(row,key);
                    if(value===null)return false;
                    if(filter.text!==undefined)return value.toLowerCase().includes(filter.text.toLowerCase());
                    return value>=filter.min&&value<=filter.max;
                });
            }
            return rows;
        }
        function apply(rows,state) {
            rows=filterRows(rows,state.filters);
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
                else {
                    input.type='number';
                    if(key!=='stable'&&key!=='average')input.min='0';
                    input.step=key==='distance'||key==='average'?'any':'1';input.max=String(Number.MAX_SAFE_INTEGER);
                }
                if(value!=null&&(Number.isFinite(value)||name==='text'))input.value=String(value);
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
                const min=first.value?first.valueAsNumber:first.min==='0'?0:-Infinity,max=last.value?last.valueAsNumber:Infinity;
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
        function header(tr,state,key,title,disabled,help,gain) {
            const th=add('th',undefined,tr);th.scope='col';
            if(key!=='name'&&key!=='tribe')th.classList.add('sg-numeric');
            if(disabled){th.textContent=title;return;}
            const selected=key===(gain||state.key);
            if(selected)th.setAttribute('aria-sort',!gain&&state.direction==='asc'?'ascending':'descending');
            if(selected&&gain)th.dataset.gains='true';
            const sort=add('button',title,th);sort.className='';sort.type='button';sort.dataset.sort=key;
            const direction=selected&&!gain?(state.direction==='asc'?'desc':'asc'):defaultSortDirection(key);
            sort.setAttribute('aria-label','Sort '+title+' '+(direction==='asc'?'ascending':'descending'));
            if(selected&&gain)sort.setAttribute('aria-label','Highest change first. Sort by current '+title);
            if(help)sort.title=help;
            sort.onclick=()=>{state.key=key;state.direction=direction;redraw('sort',key);};
            const filter=add('button',undefined,th);filter.className='';filter.type='button';filter.dataset.filter=key;
            filter.setAttribute('aria-haspopup','dialog');filter.setAttribute('aria-expanded','false');
            const active=state.filters.get(key);
            const criteria=active?(active.text??((active.min===-Infinity?'−∞':active.min)+' – '+(active.max===Infinity?'∞':active.max))):'';
            filter.setAttribute('aria-label','Filter by '+title+(active?' · '+criteria:''));
            if(active)th.dataset.filtered='true';
            filter.onclick=()=>openFilter(filter,state,key,title);
        }
        return {prepare,filterRows,apply,header,close:()=>closeMenu(),hasFilters:view=>views[view].filters.size>0,clear:view=>views[view].filters.clear()};
    }
    // Source: src/shared/column-picker.js
    // Keep the underlying column indices stable for paging, history rows and
    // distance ranks. Only the headers and cells for this table change visibility.
    function createColumnPicker(window,add,parent,settingsKey,{gain,clearGain,reorder,refit}){
        const picker=add('details',undefined,parent);picker.dataset.role='column-picker';
        const summary=add('summary','Columns',picker);
        const counter=add('span',undefined,summary);
        const sheet=add('div',undefined,picker);sheet.dataset.role='column-options';
        const fields=add('div',undefined,sheet);fields.dataset.role='column-checks';
        const footer=add('div',undefined,sheet);footer.dataset.role='column-footer';
        const info=add('span',undefined,footer);
        const reset=add('button','Show all',footer);reset.type='button';reset.dataset.action='reset-columns';
        const done=add('button','Done',footer);done.type='button';done.dataset.action='close-columns';
        const choices=new Map(),inputs=new Map();
        const keyFor=view=>settingsKey+':hidden-columns:'+view;
        const fixed=key=>key==='rank'||key==='name';
        let current,signature='',temporary=false;
        function read(view){
            if(!choices.has(view)){
                const hidden=new Set();
                try{
                    const raw=window.localStorage.getItem(keyFor(view));
                    const saved=raw&&raw.length<1024?JSON.parse(raw):null;
                    if(Array.isArray(saved))for(const key of saved){
                        if(rankingSortKeys.has(key)&&!fixed(key))hidden.add(key);
                    }
                }catch{/* Defaults also work when preferences are unavailable. */}
                choices.set(view,hidden);
            }
            return choices.get(view);
        }
        function save(view){
            try{
                window.localStorage.setItem(keyFor(view),JSON.stringify([...read(view)]));
            }catch{temporary=true;}
        }
        function close(){
            picker.open=false;summary.focus({preventScroll:true});
        }
        done.onclick=close;
        picker.onkeydown=event=>{
            if(event.key==='Escape'&&picker.open){event.preventDefault();event.stopPropagation();close();}
        };
        // Keep a temporarily revealed score visible if its header is used
        // to sort or filter. Neither action changes the saved layout.
        function shown(key){
            const {hidden,state}=current;
            return !hidden.has(key)||gain()===key||state.key===key||state.filters.has(key);
        }
        function apply(table){
            // Reapply on page changes, including when a cached row is reused.
            const visible=current.headers.map(([key])=>shown(key));
            const width=visible.filter(Boolean).length;
            for(const row of table.rows){
                if(row.dataset.role==='player-history'||row.dataset.role==='tribe-breakdown'){
                    row.cells[0].colSpan=width;
                }else{
                    for(let i=0;i<visible.length;i++){
                        const cell=row.cells[i],hide=!visible[i];
                        if(cell.hidden!==hide)cell.hidden=hide;
                    }
                }
            }
        }
        function sync(){
            const {hidden,headers}=current;
            let count=0;
            for(const [key] of headers){
                const input=inputs.get(key);
                input.checked=shown(key);
                if(input.checked)count++;
            }
            counter.textContent=count+'/'+headers.length;
            summary.setAttribute('aria-label','Columns, '+count+' of '+headers.length+' visible');
            reset.disabled=!hidden.size;
            info.textContent=temporary?'Changes apply to this panel only.':'Hiding a column clears its sort and filter.';
        }
        function change(key,show){
            const {hidden,view,state,table}=current;
            let reorderRows=false;
            if(!key)hidden.clear();
            else if(show)hidden.delete(key);
            else{
                hidden.add(key);
                reorderRows=state.filters.delete(key);
                if(state.key===key){state.key='rank';state.direction='asc';reorderRows=true;}
                if(gain()===key){clearGain();reorderRows=true;}
            }
            save(view);sync();
            if(reorderRows)reorder();
            else {apply(table);refit();}
        }
        reset.onclick=()=>change(null,true);
        function bind(view,headers,state,table){
            const hidden=read(view);
            current={view,headers,state,table,hidden};
            const next=view+'|'+headers.map(([key])=>key).join('|');
            if(next!==signature){
                signature=next;inputs.clear();fields.replaceChildren();
                for(const [key,title] of headers){
                    const label=add('label',undefined,fields);
                    const input=add('input',undefined,label);
                    input.type='checkbox';input.dataset.column=key;
                    input.disabled=fixed(key);
                    label.append(title);
                    input.onchange=()=>change(key,input.checked);
                    inputs.set(key,input);
                }
            }
            sync();picker.hidden=false;
        }
        function hide(){picker.hidden=true;picker.open=false;current=null;}
        return {bind,apply,hide};
    }
    // Source: src/shared/world-refresh.js
    // Admission is shared by both editions and every world collection on this game origin.
    // A committed start survives failure, cancellation, reloads and other tabs.
    function createWorldRefreshGate(window, interval=EDITION.worldRefreshInterval, clock=()=>Date.now()) {
        const error=(message,code,nextAllowedAt)=>Object.assign(new Error(message),{code,nextAllowedAt});
        const unavailable=()=>error('World refresh storage is unavailable. Enable IndexedDB to collect world data; cached rankings and Refresh today remain available.','WORLD_REFRESH_STORAGE');
        const origin=new URL(window.location.href).origin;
        // v0.10.16 could mark a missing map as checked after a timeout or early close.
        // Recheck that migration once, keeping the shared start and any active wait intact.
        const marker=origin+'|legacy-checked:v2';
        const transact=(claim,signal,legacy,serverPause,preflight)=>new Promise((resolve,reject)=>{
            let request,db,tx,settled=false;
            const finish=(reason,result)=>{
                if(settled)return;
                settled=true;clearTimeout(timeout);
                signal?.removeEventListener('abort',cancel);
                if(serverPause)window.removeEventListener('storage',checkPause);
                db?.close();
                if(reason)reject(reason);else resolve(result);
            };
            const interrupt=reason=>{
                if(settled)return;
                // A request can succeed while the transaction is still abortable.
                // Closing a connection alone lets queued writes commit.
                try{tx?.abort();}
                catch(cause){
                    // A commit may already be final with its event still queued.
                    // Let the actual completion or abort decide the outcome.
                    if(cause.name==='InvalidStateError')return;
                    finish(unavailable());return;
                }
                finish(reason);
            };
            const cancel=()=>interrupt(error('World refresh cancelled.','ABORT_ERR'));
            // The server can pause a different tab while this claim is queued.
            // Roll back only while the transaction is still abortable.
            const checkPause=()=>{
                if(settled||!serverPause?.blocked())return false;
                interrupt(error('Server pause. No hourly refresh used','RATE_LIMITED'));
                return true;
            };
            // Access or connectivity can change while IndexedDB opens or writes.
            // Recheck synchronously while a failed check can still abort the start.
            const canStart=()=>{
                if(settled||checkPause())return false;
                try{preflight?.();}
                catch(cause){interrupt(cause);return false;}
                return !settled;
            };
            const timeout=setTimeout(()=>{
                if(!claim){interrupt(unavailable());return;}
                const reason=error('World refresh storage timed out. No world refresh started. Refocus this tab or reopen the panel to retry.','WORLD_REFRESH_STORAGE');
                reason.preStartTimeout=true;
                interrupt(reason);
            },3000);
            if(signal?.aborted){cancel();return;}
            signal?.addEventListener('abort',cancel,{once:true});
            if(serverPause)window.addEventListener('storage',checkPause);
            try{if(!window.indexedDB)throw unavailable();request=window.indexedDB.open('sg-combined-records:world-refresh:v1',1);}catch{finish(unavailable());return;}
            request.onupgradeneeded=()=>{
                if(settled){request.transaction?.abort();return;}
                request.result.createObjectStore('starts');
            };
            request.onerror=request.onblocked=()=>finish(unavailable());
            request.onsuccess=()=>{
                db=request.result;if(settled){db.close();return;}
                let result,denial;
                try{
                    tx=db.transaction('starts',claim||legacy!==undefined?'readwrite':'readonly');
                    const store=tx.objectStore('starts'),checked=store.get(marker),read=store.get(origin);
                    read.onsuccess=()=>{
                        if(!canStart())return;
                        const now=clock(),saved=read.result;
                        // Corrupt persisted state must not silently admit a collection.
                        if(saved!==undefined&&(!Number.isSafeInteger(saved)||saved<0||!Number.isSafeInteger(saved+interval)||Number.isNaN(new Date(saved+interval).getTime()))){denial=unavailable();return;}
                        let nextAllowedAt=saved===undefined?0:saved+interval;
                        if(legacy!==undefined&&!checked.result){
                            // Only seed an expired or absent start. A concurrent live
                            // claim is authoritative, even if the previous load ran long.
                            if(nextAllowedAt<=now&&legacy>0&&legacy<=now&&legacy+interval>now){
                                store.put(legacy,origin);nextAllowedAt=legacy+interval;
                            }
                            store.put(true,marker);
                        }
                        result={nextAllowedAt,checked:Boolean(checked.result||legacy!==undefined)};
                        if(!claim)return;
                        if(now<nextAllowedAt){denial=error('World refresh available '+new Date(nextAllowedAt).toLocaleString()+'.','WORLD_REFRESH_COOLDOWN',nextAllowedAt);return;}
                        if(!Number.isSafeInteger(now)||now<0||!Number.isSafeInteger(now+interval)||Number.isNaN(new Date(now+interval).getTime())){denial=unavailable();return;}
                        store.put(now,origin);
                        const written=store.put(true,marker);
                        // localStorage may already be updated before its event arrives.
                        if(serverPause||preflight)written.onsuccess=canStart;
                        result={nextAllowedAt:now+interval};
                    };
                    tx.oncomplete=()=>finish(denial,result);
                    tx.onerror=tx.onabort=()=>finish(unavailable());
                }catch{interrupt(unavailable());}
            };
        });
        if(!interval)return {read:async()=>({nextAllowedAt:0}),claim:async()=>({nextAllowedAt:0})};
        async function read(legacyTime){
            let state=await transact(false);
            if(!state.checked&&legacyTime){
                let legacy;
                try{legacy=await legacyTime();}catch{/* Unreadable history is different from empty history. */}
                if(!Number.isSafeInteger(legacy)||legacy<0||Number.isNaN(new Date(legacy+interval).getTime())){
                    throw error('Could not verify the last world refresh. Refocus this tab or reopen the panel to retry.','WORLD_REFRESH_STORAGE');
                }
                state=await transact(false,undefined,legacy);
            }
            return {nextAllowedAt:state.nextAllowedAt};
        }
        return {read,claim:({signal,serverPause,preflight}={})=>transact(true,signal,undefined,serverPause,preflight)};
    }

    // Hold one collection across both editions, including response bodies and
    // the Full -> Quick handoff. Acquire before committing the hourly start.
    function createCollectionLock(window,onLost) {
        const name='sg-combined-records:collection:v1';
        const busy=()=>new Error('Another tab is refreshing. Try again when it finishes.');
        const unavailable=()=>Object.assign(new Error('Could not coordinate refreshes across tabs. Try again.'),{code:'COLLECTION_LOCK_LOST'});
        let locks;
        try{locks=window.navigator?.locks;}catch{/* Try IndexedDB if the browser blocks this API. */}
        if(locks?.request){
            // The browser also releases this lock if the owning tab disappears.
            return signal=>new Promise((resolve,reject)=>{
                const done=locks.request(name,{ifAvailable:true},lock=>{
                    aborted(signal);
                    if(!lock)throw busy();
                    return new Promise(finish=>resolve({release(){finish();return done;}}));
                });
                done.catch(reject);
            });
        }

        // Older browsers can use a short renewable IndexedDB lease instead.
        // Without either API the world gate already blocks world collections.
        let storage;
        try{storage=window.indexedDB;}catch{return null;}
        if(!storage)return null;
        const key=window.location.origin,lifetime=90000;
        const change=operation=>new Promise((resolve,reject)=>{
            let db,tx,settled=false,result;
            function finish(error){
                if(settled)return;
                settled=true;clearTimeout(timer);db?.close();
                if(error)reject(error);else resolve(result);
            }
            const fail=()=>finish(unavailable());
            const timer=setTimeout(()=>{
                try{tx?.abort();}catch{/* The lease also expires after a lost commit event. */}
                fail();
            },3000);
            let open;
            try{open=storage.open(name,1);}catch{fail();return;}
            open.onerror=open.onblocked=fail;
            open.onupgradeneeded=()=>open.result.createObjectStore('active');
            open.onsuccess=()=>{
                db=open.result;
                if(settled){db.close();return;}
                try{
                    tx=db.transaction('active','readwrite');
                    tx.onabort=tx.onerror=fail;
                    tx.oncomplete=()=>finish();
                    const store=tx.objectStore('active'),read=store.get(key);
                    read.onsuccess=()=>{
                        if(settled)return;
                        try{result=operation(store,read.result,Date.now());}
                        catch(error){finish(error);}
                    };
                }catch{fail();}
            };
        });
        return async signal=>{
            const owner=window.crypto.getRandomValues(new Uint32Array(4)).join('-');
            const claim=(store,now)=>{
                const until=now+lifetime;
                store.put({owner,until},key);
                return until;
            };
            let expires=await change((store,current,now)=>{
                aborted(signal);
                if(current?.until>now&&current.until<=now+lifetime)throw busy();
                return claim(store,now);
            });
            // Never let an expired owner restart requests or delete a newer lease.
            const timer=window.setInterval(async()=>{
                try{
                    expires=await change((store,current,now)=>{
                        if(current?.owner!==owner||current.until<=now)throw busy();
                        return claim(store,now);
                    });
                }catch{expires=0;window.clearInterval(timer);}
            },30000);
            return {
                check(){
                    const remaining=expires-Date.now();
                    if(remaining<=REQUEST_TIMEOUT_MS+EDITION.minimumDelay||remaining>lifetime){
                        onLost();
                        throw unavailable();
                    }
                },
                async release(){
                    window.clearInterval(timer);
                    try{await change((store,current)=>{if(current?.owner===owner)store.delete(key);});}
                    catch{/* A lost lease expires on its own. */}
                }
            };
        };
    }
    // Source: src/shared/diagnostics.js
    // The local summary never initiates a game request. Inspect stored history
    // only when the user expands Record information or Settings.
    function createDiagnostics(add,recordInfo,settings,readSummary) {
        const coverage=add('div',undefined,recordInfo);
        coverage.dataset.role='coverage';
        const periods=add('div',undefined,recordInfo);
        periods.dataset.role='periods';
        recordInfo.firstElementChild.after(coverage,periods);
        const storage=add('div',undefined,settings);
        storage.dataset.role='local-storage';
        const usage=add('span',undefined,storage);
        const clear=add('button','Clear older history',storage);
        clear.dataset.action='clear-history';clear.type='button';
        const feedback=add('span',undefined,storage);
        feedback.setAttribute('role','status');
        const date=time=>time?new Date(time).toLocaleString():'Unavailable';
        const bytes=value=>value<1024?value+' B':value<1048576?(value/1024).toFixed(1)+' KiB':(value/1048576).toFixed(1)+' MiB';
        let current,details,pending,locked=true;
        const updateButton=()=>{
            const matches=details?.storedAt&&(current.saved?details.storedAt===current.loadedAt:details.storedAt<current.loadedAt);
            clear.disabled=locked||!matches||details.count<=details.retained;
        };
        function display(data){
            const mode=current.includeVillages?'on':'off';
            const samples=data.count.toLocaleString()+(data.count===1?' reading':' readings');
            usage.textContent='Villages '+mode+' · '+samples+' · about '+bytes(data.bytes)+' of ranking data';
            if(data.oldestAt)usage.textContent+=' · since '+date(data.oldestAt);
            if(!current.saved)usage.textContent+=' · Current result is unsaved. Latest saved ranking: '+date(data.storedAt)+'.';
            periods.replaceChildren();
            const line=(name,records,stats,strong=false)=>{
                for(const text of [name,records,stats])add(strong?'strong':'span',text,periods);
            };
            line('Comparison','Records since','Statistics since',true);
            const previous=current.previous?.loadedAt;
            line('Last full',date(previous),date(current.fullScoreBaseline?.loadedAt));
            for(const days of [1,7,30]){
                const pair=data.periods[days];
                line(days===1?'24 hours':days+' days',date(pair.records),date(pair.stats));
            }
            updateButton();
        }
        function inspect(){
            if(!current?.complete||pending||details||(!recordInfo.open&&!settings.open))return;
            const source=current;
            pending=Promise.resolve().then(()=>readSummary(source)).then(data=>{
                if(source!==current)return;
                details=data;display(data);
            }).catch(()=>{
                if(source!==current)return;
                usage.textContent=periods.textContent='Saved history details unavailable.';
            }).finally(()=>{if(source===current)pending=null;});
        }
        recordInfo.addEventListener('toggle',inspect);
        settings.addEventListener('toggle',inspect);
        function show(model){
            if(current===model)return;
            current=model;details=null;pending=null;
            coverage.replaceChildren();feedback.textContent='';
            coverage.hidden=periods.hidden=!model?.complete;
            if(model?.complete){
                const names={points:'Points',oda:'ODA',odd:'ODD',ods:'ODS',odTotal:'OD total'};
                add('strong','Coverage',coverage);
                for(const key of PLAYER_SNAPSHOT_SCORES){
                    const count=model.coverage[key];
                    const item=add('span',names[key]+' '+count.toLocaleString()+' / '+model.rows.length.toLocaleString(),coverage);
                    if(count<model.rows.length)item.dataset.partial='true';
                }
            }
            usage.textContent=periods.textContent=model?.complete?'Reading local history…':'No saved ranking for this view.';
            updateButton();inspect();
        }
        function setLocked(value){locked=value;updateButton();}
        return {show,setLocked,clear,feedback,get storedAt(){return details?.storedAt;}};
    }

    function confirmCollection(window,action,includeVillages) {
        const scope={
            full:'Full Refresh rebuilds player and tribe rankings, '+(includeVillages?'including village records, ':'excluding village records, ')+'and updates statistics, tribe performance and the map. If the ranking is incomplete, Quick Refresh can update the saved player list’s statistics and map within this same collection.',
            quick:'Quick Refresh reads six public files for points, OD, tribe performance and the map. The resource ranking and its tribe assignments stay unchanged.',
            map:'Refresh continents updates village positions, distances and continent membership only. Rankings and scores stay unchanged.'
        };
        return window.confirm(scope[action]+'\n\nThis uses the one world refresh available for the next hour, even if it fails or you cancel after starting. Continue?');
    }
    // Source: src/shared/refresh-report.js
    // A best-effort local receipt never grants or delays a collection. Persist
    // fixed codes only, since errors can contain private URLs or page content.
    function createRefreshReport(window,add,statusCopy,settings) {
        const key='sg-combined-records:last-refresh:v1';
        const detail=add('div',undefined,settings),warning=add('span',undefined,statusCopy);
        detail.dataset.role='last-refresh';warning.dataset.role='refresh-warning';
        warning.setAttribute('aria-live','polite');
        const actions={full:'Full Refresh',quick:'Quick Refresh',map:'Map refresh'};
        const stages={rankings:'rankings',statistics:'statistics',today:'Today',map:'map',saving:'local save'};
        const messages={
            pending:'No recorded result. Check other tabs.',
            timeout:'Storage timed out before the start. No hourly refresh used.',
            blocked:'Storage unavailable before the start. No hourly refresh used.',
            cancelled:'Cancelled.',
            limited:'The server paused requests.',
            access:'The game returned a login, verification or error page.',
            changed:'The ranking changed or was incomplete.',
            partial:'The server returned a partial ranking page.',
            format:'Ranking page could not be verified.',
            stale:'A newer saved ranking was found.',
            staleMap:'A newer saved map was found.',
            offline:'Offline after the hourly refresh started.',
            network:'Request failed or timed out.',
            export:'The public data was missing or invalid.',
            storage:'Could not save locally.',
            failed:'Could not complete the refresh.',
            saved:'Saved.'
        };
        const validHttp=value=>value===206||Number.isInteger(value)&&value>=400&&value<=599;
        let current,latestReport,displayedMode,savedAt=0,closed=false;
        function read(){
            try{
                const raw=window.localStorage.getItem(key);
                if(!raw||raw.length>512)return null;
                const data=JSON.parse(raw);
                const code=(list,value)=>typeof value==='string'&&Object.hasOwn(list,value);
                if(!Number.isSafeInteger(data?.at)||data.at<=0||data.at>Date.now()||
                    !code(actions,data.action)||!code(stages,data.stage)||!code(messages,data.result)||
                    !['none','saved','unsaved'].includes(data.primary)||typeof data.gaps!=='boolean'||
                    data.fallback!==undefined&&(data.action!=='full'||data.fallback!==true)||
                    data.includeVillages!==undefined&&typeof data.includeVillages!=='boolean'||
                    data.http!==undefined&&!validHttp(data.http))return null;
                return data;
            }catch{return null;}
        }
        function show(data){
            latestReport=data;
            detail.hidden=!data;warning.hidden=true;
            detail.textContent=warning.textContent='';
            if(!data)return;
            const {at,action,stage,result,primary,gaps,http}=data;
            const mode=data.includeVillages===undefined?'':' · Villages '+(data.includeVillages?'on':'off');
            const label=actions[action]+mode+' · '+new Date(at).toLocaleString()+' · ';
            const subject=action==='full'&&!data.fallback?'Ranking':'Statistics';
            const partial=primary==='unsaved'?subject+' not saved. ':
                primary==='saved'&&result!=='saved'?subject+' saved. ':'';
            const problem=!['saved','timeout','blocked','pending','cancelled','storage','stale','staleMap'].includes(result);
            let note=messages[result];
            if(result==='access'&&http)note='The server denied access.';
            if(data===current)note='In progress.';
            if(result==='saved'&&primary==='unsaved')note='Map saved.';
            if(result==='cancelled'&&primary==='saved')note='Map update cancelled.';
            if(result==='storage'&&(primary!=='none'||action==='map'))note='Could not save the map locally.';
            if(http)note=note.replace(/\.$/,'')+' (HTTP '+http+').';
            const fallback=data.fallback?'Ranking incomplete. Quick Refresh · ':'';
            if(data.fallback&&result==='saved')note='Statistics and map saved.';
            const summary=label+fallback+partial+(problem?'Failed during '+stages[stage]+'. ':'')+
                note+(gaps?' Some statistics unavailable.':'');
            detail.textContent=summary;
            // Settings keeps the latest attempt across modes. Don't attach its
            // failed-save banner to another ranking or a later successful save.
            if(primary==='unsaved'&&(savedAt>at||displayedMode!==undefined&&
                data.includeVillages!==undefined&&data.includeVillages!==displayedMode))return;
            if(data!==current&&(data.fallback||result!=='saved'||gaps||primary==='unsaved')){
                warning.textContent=summary;warning.hidden=false;
            }
        }
        function record(data){
            const latest=read();
            if(latest&&latest.at>data.at){show(latest);return;}
            try{
                window.localStorage.setItem(key,JSON.stringify(data));
                // Storage events only reach other documents. A save can settle
                // after this panel closed and another opened on the same page.
                if(closed)window.dispatchEvent(new window.Event(key));
            }catch{/* The panel still shows the outcome. */}
            show(data);
        }
        function finish(error){
            if(!current)return;
            const data=current;
            current=null;
            // Cancellation can race with a local commit. The transaction
            // result decides whether the data was actually saved.
            if(error&&data.result==='cancelled'){record(data);return;}
            if(!error)data.result='saved';
            else{
                const http=error.httpStatus??error.cause?.httpStatus??error.transientResponse?.status;
                if(validHttp(http))data.http=http;
                const message=error.message||'';
                if(error.code==='RATE_LIMITED'||http===429)data.result='limited';
                else if(error.code==='OFFLINE')data.result='offline';
                else if(error.code==='PARTIAL_RANKING')data.result='partial';
                else if(error.code==='STALE_RANKING_SNAPSHOT')data.result='stale';
                else if(error.code==='STALE_MAP_SNAPSHOT')data.result='staleMap';
                else if(data.stage==='saving')data.result='storage';
                else if(error.code==='ACCESS_DENIED')data.result='access';
                else if(error.code==='INCOMPLETE_RANKING'||/incomplete|ranking position|different page position|repeated player/i.test(message))data.result='changed';
                else if(http||['AbortError','TypeError'].includes(error.cause?.name??error.name)||/timed out/i.test(message))data.result='network';
                else if(data.stage==='statistics'||data.stage==='map')data.result='export';
                else data.result=data.stage==='rankings'?'format':'failed';
            }
            record(data);
        }
        function cancel(){
            if(!current)return;
            const data=current;
            data.result='cancelled';
            if(data.stage==='saving')return;
            current=null;record(data);
        }
        function onStorage(event){if(!current&&(event.key===key||event.key===null))show(read());}
        const onReceipt=()=>{if(!current)show(read());};
        window.addEventListener('storage',onStorage);
        window.addEventListener(key,onReceipt);
        show(read());
        return {
            start(action,at){
                current={at,action,stage:action==='full'?'rankings':action==='quick'?'statistics':'map',
                    result:'pending',primary:'none',gaps:false};
                record(current);
            },
            blocked(action,at,error){
                record({at,action,stage:'saving',result:error.preStartTimeout?'timeout':'blocked',primary:'none',gaps:false});
            },
            fallback(){
                if(!current)return;
                current.fallback=true;current.stage='statistics';
                record(current);
            },
            stage(name){if(current)current.stage=name;},
            setSnapshot({includeVillages,saved,loadedAt}){
                displayedMode=includeVillages;
                savedAt=saved?loadedAt:0;
                if(latestReport?.primary==='unsaved')show(latestReport);
            },
            primary(saved,gaps=false,includeVillages){
                if(!current)return;
                const data=current;
                if(!saved)data.includeVillages=includeVillages;
                data.primary=saved?'saved':'unsaved';data.gaps=gaps;data.stage='map';
                if(data.result==='cancelled')current=null;
                record(data);
            },
            updateSave(at,part){
                // Repair only the receipt for this attempt. A separate map
                // download failure, missing statistics or a newer report stands.
                if(!latestReport||latestReport.at!==at||current)return;
                const data={...latestReport};
                if(part==='primary')data.primary='saved';
                else if(part==='stale'){data.primary='none';data.result='stale';}
                else{
                    if(data.action==='quick'||data.fallback)data.primary='saved';
                    data.result=part==='map'?'saved':part;
                }
                record(data);
            },
            finish,cancel,
            close(){
                closed=true;
                window.removeEventListener('storage',onStorage);
                window.removeEventListener(key,onReceipt);
            }
        };
    }
    // Source: src/shared/updates.js
    // The full roster always supplies names, tribes, records, dates and ranks.
    function overlayScores(full,stats) {
        const byId=new Map(stats.map(row=>[row.id,row]));
        return full.map(row=>{
            const scores=byId.get(row.id),copy={...row};
            for(const key of PLAYER_SNAPSHOT_SCORES)copy[key]=scores?.[key]??null;
            return copy;
        });
    }

    // A statistics date requires at least one actual pair, including a zero.
    function scoreMatcher(rows){
        const byId=new Map(rows.map(row=>[row.id,row]));
        return previous=>previous.some(old=>{
            const row=byId.get(old.id);
            return row&&PLAYER_SNAPSHOT_SCORES.some(key=>validSnapshotScore(row[key])&&validSnapshotScore(old[key]));
        });
    }
    function fullScoreBaseline(model){
        if(!model.statsLoadedAt)return null;
        const baseline=model.statsLoadedAt>model.loadedAt?{rows:model.fullRows,loadedAt:model.loadedAt}:model.previous;
        return baseline&&scoreMatcher(model.rows)(baseline.rows)?baseline:null;
    }

    // Public scores can have a different comparison date from the ranking.
    function scoreChanges(rows,baseline) {
        const result=new Map();
        if(!baseline)return result;
        const byId=new Map(baseline.rows.map(row=>[row.id,row]));
        for(const row of rows){
            const old=byId.get(row.id);
            if(!old)continue;
            const change={};
            for(const key of PLAYER_SNAPSHOT_SCORES){
                if(validSnapshotScore(row[key])&&validSnapshotScore(old[key]))change[key+'Delta']=row[key]-old[key];
            }
            result.set(row.id,change);
        }
        return result;
    }

    // The full timestamps remain available in the comparison details.
    function compactComparisonDate(time) {
        const date=new Date(time);
        return date.toLocaleString(undefined,{
            day:'numeric',month:'short',year:date.getFullYear()===new Date(Date.now()).getFullYear()?undefined:'numeric',
            hour:'2-digit',minute:'2-digit'
        });
    }

    function compareRankingSources(model,records,stats) {
        model.changes=records?compareSnapshots(model.rows,records.rows):null;
        model.scoreChanges=stats===records?model.changes?.players:scoreChanges(model.rows,stats);
        const description=baseline=>baseline?compactComparisonDate(baseline.loadedAt)+
            (baseline.saved===false?' (not saved)':''):'no history';
        model.comparisonText=records===stats||records&&stats&&records.loadedAt===stats.loadedAt
            ?records?'Since '+description(records):'Changes: — · No matching previous snapshot'
            :'Records: '+description(records)+' · Stats: '+description(stats);
        const odKeys=Object.keys(DEFEATED_PATHS);
        const hasOD=list=>list.some(row=>odKeys.some(key=>validSnapshotScore(row[key])));
        model.odHint=!hasOD(model.rows)?'No opponents defeated scores in this snapshot. Use the main Refresh controls to collect available scores. Changes need two recorded values.':
            !stats||!hasOD(stats.rows)?'OD changes appear after two complete snapshots contain scores for the same player and category.':'';
    }

    function formatRemaining(ms) {
        const seconds=Math.max(0,Math.ceil(ms/1000));
        return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
    }

    function updateAge(element,label,stamp,now,relative=false) {
        const minutes=Math.floor((now-stamp)/60000);
        const valid=Number.isSafeInteger(stamp)&&stamp>0&&minutes>=0;
        const age=!valid?'—':minutes<1?'just now':minutes<60?minutes+'m':minutes<1440?Math.floor(minutes/60)+'h':Math.floor(minutes/1440)+'d';
        const value=label+' '+age+(relative&&valid&&minutes>=1?' ago':'');
        if(element.textContent!==value)element.textContent=value;
        element.dataset.age=!valid?'unknown':minutes<60?'recent':minutes<1440?'older':'stale';
        if(relative)element.setAttribute('aria-label',value);
        else element.setAttribute('aria-label',label+(valid?' collected '+new Date(stamp).toLocaleString():' unavailable'));
    }

    // Treat notifications as hints only. Read authoritative time and records back
    // from this origin's databases, never install rows from a message.
    function connectRecordsTabs(window,onChange) {
        const name='sg-combined-records:updates:v1';
        let channel,closed=false;
        try{
            channel=new window.BroadcastChannel(name);
            channel.onmessage=event=>{
                if(['gate','map','full','quick','partial','cleanup','cleanup:villages','cleanup:resources'].includes(event.data))onChange(event.data);
            };
        }catch{/* IndexedDB admission also serializes browsers without notifications. */}
        return {
            send(type){
                if(!channel)return;
                try{
                    // A committed write may complete after this panel was removed.
                    const sender=closed?new window.BroadcastChannel(name):channel;
                    try{sender.postMessage(type);}finally{if(closed)sender.close();}
                }catch{/* Best effort only. */}
            },
            close(){closed=true;channel?.close();}
        };
    }

    async function collectPlayerScores(rows,{signal,pace,fetch,url,progress,strict=false}) {
        const result=rows.map(row=>({...row})),unavailable=[];
        let tribeRoster=null;
        const rosterColumn={oda:4,odd:5,ods:6,odTotal:7};
        const labels={points:'Player points',oda:'ODA',odd:'ODD',ods:'ODS',odTotal:'OD total'};
        if(rows.length)for(const field of PLAYER_SNAPSHOT_SCORES){
            progress(labels[field]);
            await pace();
            aborted(signal);
            const path=field==='points'?'/map/player.txt':DEFEATED_PATHS[field];
            const request={field,url:new URL(path,url).href,fetch,signal,pace};
            let scores;
            try{
                if(field==='points'){
                    ({points:scores,tribeRoster}=await loadMapExport(request,path,text=>parsePlayerExport(text,true)));
                }else scores=await loadDefeated(request);
            }catch(error){
                if(signal.aborted||stopsCollection(error))throw error;
                if(strict)throw new Error(labels[field]+' unavailable. '+error.message,{cause:error});
                unavailable.push(labels[field]+' unavailable.');
            }
            aborted(signal);
            for(const row of result)row[field]=scores?.get(row.id)??null;
            if(tribeRoster&&scores&&field!=='points'){
                for(const member of tribeRoster)member[rosterColumn[field]]=scores.get(member[0])??null;
            }
        }
        return {rows:result,unavailable,tribeRoster};
    }
    // Source: src/shared/personal-history.js
    // A private, origin-scoped database shared by both editions. Each player
    // has one bounded array per world, separate from Today and public records.
    function createPersonalHistory(window,world) {
        const id=String(window.game_data?.player?.id??'');
        const key=[world,id],storeName='observations',limit=31*24;
        const initialWorld=window.game_data?.world;
        function context(){
            try{
                const url=new URL(window.location.href);
                const expected=/^[a-z0-9_-]{1,40}$/i.test(initialWorld||'')?initialWorld:url.hostname;
                if(!/^https?:$/.test(url.protocol)||url.searchParams.has('t')||world!==expected||
                    !/^[1-9]\d{0,29}$/.test(id)||String(window.game_data?.player?.id)!==id||
                    window.game_data?.world!==initialWorld)return null;
                return url.origin;
            }catch{return null;}
        }
        const origin=context();
        function normalize(value){
            if(!value||value.cached||value.pageOnly||value.mixed||value.liveCategories)return null;
            const {date,time,loot,scavenge,villages,total}=value;
            if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date))return null;
            const stamp=Date.parse(date+'T00:00:00Z');
            if(!Number.isFinite(stamp)||stamp<0||new Date(stamp).toISOString().slice(0,10)!==date)return null;
            if(![loot,scavenge,villages,total].every(validSnapshotScore)||loot+scavenge!==total)return null;
            // The standalone reader makes serverTimes non-enumerable. Copy only
            // validated score fields, never names, navigation or session data.
            const serverTimes=Object.fromEntries(personalFields.map(field=>[field,value.serverTimes?.[field]]));
            if(!Object.values(serverTimes).every(validPersonalTime)||time!==personalTimeRange(serverTimes))return null;
            return {date,time,loot,scavenge,villages,total,serverTimes};
        }
        function retain(raw,day,incoming){
            const first=new Date(Date.parse(day+'T00:00:00Z')-30*86400000).toISOString().slice(0,10);
            const hours=new Map();
            let newerDay=false;
            function include(row){
                if(!row||row.date<first)return;
                if(row.date>day){newerDay=true;return;}
                // A reading spanning two hours belongs to the hour it completed.
                const slot=row.date+'T'+row.time.slice(-8,-6);
                const previous=hours.get(slot);
                if(previous&&personalFields.some(field=>previous.serverTimes[field]>row.serverTimes[field]))return;
                hours.set(slot,row);
            }
            if(Array.isArray(raw))for(const item of raw.slice(-limit))include(normalize(item));
            // An old tab must not discard tomorrow's samples during compaction.
            if(incoming&&!newerDay)include(incoming);
            const rows=[...hours.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.time.slice(-8).localeCompare(b.time.slice(-8)));
            const write=!newerDay&&(incoming||Array.isArray(raw)&&raw.length!==rows.length);
            return {rows,write};
        }
        async function transact(action,data){
            const clearing=action==='clear',empty=clearing?false:[];
            if(!origin||context()!==origin)return empty;
            const day=clearing?null:serverDay(window.document);
            if(!clearing&&!day)return empty;
            const incoming=action==='save'&&data?.date===day?normalize(data):null;
            const current=()=>context()===origin&&(clearing||serverDay(window.document)===day);
            return new Promise((resolve,reject)=>{
                let settled=false,db,tx,result=empty;
                function finish(error){
                    if(settled)return;
                    settled=true;clearTimeout(timer);db?.close();
                    if(error)reject(error);
                    else resolve(current()?result:empty);
                }
                function stop(error){
                    if(settled)return;
                    try{tx?.abort();}catch{/* The transaction may have already finished. */}
                    result=empty;finish(error);
                }
                function active(){
                    if(settled)return false;
                    if(current())return true;
                    stop();return false;
                }
                const timer=setTimeout(()=>stop(new Error('Personal history storage timed out.')),3000);
                const failed=()=>finish(new Error('Personal history storage is unavailable.'));
                let request;
                try{request=window.indexedDB.open('sg-combined-records:personal-history:v1',1);}
                catch{failed();return;}
                request.onblocked=()=>finish(new Error('Personal history storage is blocked.'));
                request.onerror=failed;
                request.onupgradeneeded=()=>{
                    if(!active()){request.transaction.abort();return;}
                    request.result.createObjectStore(storeName);
                };
                request.onsuccess=()=>{
                    db=request.result;
                    if(!active()){db.close();return;}
                    try{
                        // Read, prune and replace within a single transaction so
                        // concurrent tabs cannot lose another hour's observation.
                        tx=db.transaction(storeName,'readwrite');
                        tx.oncomplete=()=>finish();
                        tx.onerror=tx.onabort=failed;
                        const store=tx.objectStore(storeName);
                        if(clearing){
                            store.delete(key).onsuccess=()=>{if(active())result=true;};
                            return;
                        }
                        const read=store.get(key);
                        read.onsuccess=()=>{
                            if(!active())return;
                            const {rows,write}=retain(read.result,day,incoming);
                            result=rows;
                            if(write)store.put(rows,key).onsuccess=active;
                        };
                    }catch(error){stop(error);}
                };
            });
        }
        return {read:()=>transact('read'),save:data=>transact('save',data),clear:()=>transact('clear')};
    }
    // Source: src/shared/daily-performance.js
    function personalSeconds(time){
        if(!validPersonalTime(time))return NaN;
        const [h,m,s]=time.split(':').map(Number);
        return h*3600+m*60+s;
    }

    // Use the server clock attached to each amount. Reopening cached values
    // hours later must not lower the estimate or turn a page fragment into a day.
    function projectResources(data){
        if(!data||data.pageOnly||![data.total,data.loot,data.scavenge].every(validSnapshotScore)||
            data.total!==data.loot+data.scavenge)return null;
        const estimate={};
        for(const key of ['loot','scavenge']){
            const seconds=personalSeconds(data.serverTimes?.[key]??data.time);
            if(!(seconds>=3600))return null;
            estimate[key]=Math.round(data[key]*(86400/seconds));
        }
        estimate.total=estimate.loot+estimate.scavenge;
        return validSnapshotScore(estimate.total)?estimate:null;
    }

    function comparePersonalDays(rows,date,current){
        const today=Date.parse(date+'T00:00:00Z');
        const cutoff=current?personalSeconds(current.time.slice(-8)):NaN;
        const matches=new Map(),latest=new Map();
        // Rows are chronological. Take at most one reading per calendar day,
        // never a later time just because it falls closer to the cutoff.
        for(const row of rows){
            const days=(today-Date.parse(row.date+'T00:00:00Z'))/86400000;
            if(days<0||days>30)continue;
            latest.set(days,row);
            const age=cutoff-personalSeconds(row.time.slice(-8));
            if(days>=1&&days<=7&&age>=0&&age<=3600)matches.set(days,row);
        }
        const average=key=>matches.size?[...matches.values()].reduce((sum,item)=>sum+item[key],0)/matches.size:null;
        return {latest,yesterday:matches.get(1),count:matches.size,average};
    }

    function createDailyPerformance(window,add,section,world,todayCache){
        const store=createPersonalHistory(window,world);
        const block=add('div');block.dataset.role='daily-performance';section.after(block);
        const strip=add('div',undefined,block);strip.dataset.role='daily-strip';
        const projection=add('span',undefined,strip);projection.dataset.role='today-projection';
        const toggle=add('button','Daily history',strip);
        toggle.type='button';toggle.className='';toggle.dataset.action='daily-history';
        toggle.setAttribute('aria-expanded','false');
        const body=add('div',undefined,block);body.hidden=true;body.id='sg-daily-history';
        toggle.setAttribute('aria-controls',body.id);
        const labels={total:'Total',loot:'Plundered',scavenge:'Scavenged',villages:'Villages plundered'};
        const number=value=>value==null?'—':Math.round(value).toLocaleString();
        let data,record,day,rows=null,error='',pending=false,generation=0,disposed=false;
        function makeTable(role,titles,parent=body){
            const table=add('table',undefined,parent);
            table.className='vis';table.dataset.role=role;
            const head=add('tr',undefined,add('thead',undefined,table));
            for(const title of titles)add('th',title,head).scope='col';
            return add('tbody',undefined,table);
        }
        function draw(){
            if(body.hidden||disposed)return;
            body.replaceChildren();
            if(error)add('div',error,body).setAttribute('role','status');
            if(!rows){
                if(!error)add('div','Reading local history…',body);
                return;
            }
            const current=data&&!data.pageOnly&&!data.mixed?data:null;
            const {latest,yesterday,count,average}=comparePersonalDays(rows,day,current);
            if(current){
                const summary=makeTable('daily-comparison',['Metric','Today','Yesterday'+(yesterday?' · '+yesterday.time.slice(-8):''),
                    '7-day avg ('+count+'/7)','vs avg','To beat record']);
                for(const [key,label] of Object.entries(labels)){
                    const tr=add('tr',undefined,summary);tr.dataset.metric=key;
                    add('th',label,tr).scope='row';
                    const avg=average(key);
                    for(const value of [current[key],yesterday?.[key],avg])add('td',number(value),tr);
                    const change=avg>0?Math.round((current[key]/avg-1)*1000)/10:null;
                    const delta=add('td',change==null?'—':(change>0?'+':'')+change.toLocaleString()+'%',tr);
                    if(change)delta.dataset.sign=change>0?'gain':'loss';
                    // The resource records can come from different days.
                    const best=key==='total'?null:record?.[key];
                    add('td',best>0?(current[key]>best?'Beaten':number(best-current[key]+1)):'—',tr);
                }
                add('div','Compared at '+current.time.slice(-8)+' server time. Each day contributes its latest saved reading at or up to one hour before that time. Missing days are skipped. The total combines separate records.',body);
            }else add('div','Use Refresh today for a complete reading to compare with past days.',body);
            if(latest.size){
                const log=add('details',undefined,body);
                add('summary','Last reading per day · '+latest.size+(latest.size===1?' day':' days'),log);
                const best=[];
                for(const days of [7,30]){
                    let highest;
                    for(const [age,row] of latest)if(age>=1&&age<=days&&(!highest||row.total>highest.total))highest=row;
                    if(highest)best.push(days+' days · '+number(highest.total)+' on '+highest.date+' at '+highest.time.slice(-8));
                }
                if(best.length)add('div','Best observed totals over the previous '+best.join('  /  '),log);
                const list=makeTable('daily-log',['Server date','Last read',...Object.values(labels)],log);
                for(const row of [...latest.values()].reverse()){
                    const tr=add('tr',undefined,list);
                    add('th',row.date,tr).scope='row';
                    add('td',row.time.slice(-8),tr);
                    for(const key of Object.keys(labels))add('td',number(row[key]),tr);
                }
            }else add('div','No daily readings saved yet.',body);
            const footer=add('div',undefined,body);footer.dataset.role='daily-privacy';
            add('span','This browser saves the last complete reading per server hour for today and the previous 30 days. Readings may be partial days.',footer);
            const clear=add('button','Clear personal history',footer);
            clear.type='button';clear.dataset.action='clear-personal-history';clear.disabled=!rows.length||Boolean(pending);
            clear.onclick=()=>{
                if(!todayCache.eligible()||!window.confirm('Clear saved personal history for this player and world? Today and the rankings will stay.'))return;
                clear.disabled=true;run('clear');
            };
        }
        async function run(action,value){
            const ticket=++generation;
            pending=true;
            try{
                const result=await store[action](value);
                if(disposed||ticket!==generation||!todayCache.eligible())return;
                if(action==='clear'&&!result)throw Error();
                rows=action==='clear'?[]:result;error='';
            }catch{
                if(disposed||ticket!==generation)return;
                error=action==='clear'?'Could not clear personal history.':'Personal history unavailable. Reopen to retry.';
                if(action!=='clear')rows=null;
            }finally{
                if(!disposed&&ticket===generation){
                    pending=false;
                    if(todayCache.eligible()&&day===serverDay(window.document))draw();
                }
            }
        }
        function collapse(){
            body.hidden=true;body.replaceChildren();toggle.setAttribute('aria-expanded','false');
        }
        toggle.onclick=()=>{
            if(!body.hidden){collapse();return;}
            if(!todayCache.eligible()||day!==serverDay(window.document))return;
            body.hidden=false;toggle.setAttribute('aria-expanded','true');
            rows=null;error='';
            if(!pending)run('read');
            draw();
        };
        function update(value,ownRecord,expired){
            const next=serverDay(window.document);
            if(expired||day!==next){
                collapse();rows=null;error='';
                generation++;pending=false;
            }
            day=next;data=!expired&&day&&value?.date===day?value:null;record=ownRecord;
            const estimate=projectResources(data);
            toggle.hidden=expired||!day||!todayCache.eligible();
            block.hidden=!estimate&&toggle.hidden;
            projection.replaceChildren();
            projection.removeAttribute('title');
            if(estimate){
                projection.title='Estimated at server midnight if each resource keeps its average pace since midnight at the time it was read.';
                add('span','Est. by midnight',projection);
                add('strong','≈ '+number(estimate.total)+' total',projection);
                add('span',number(estimate.loot)+' plundered',projection);
                add('span',number(estimate.scavenge)+' scavenged',projection);
            }else if(!toggle.hidden){
                const early=data&&!data.pageOnly&&['loot','scavenge'].some(key=>personalSeconds(data.serverTimes?.[key]??data.time)<3600);
                projection.textContent=early?'Midnight estimate available with readings from 01:00 server time.':'Refresh today for a midnight estimate.';
            }
            draw();
        }
        return {update,dayChanged:next=>day!==next,save:value=>run('save',value),dispose(){disposed=true;collapse();}};
    }
    // Source: src/shared/player-chart-controls.js
    function playerChartMetrics(includeVillages){
        return [
            ['points','Points'],['oda','ODA'],['odd','ODD'],['ods','ODS'],['odTotal','OD total'],
            ['total','Combined total'],['loot','Plundered'],['scavenge','Scavenged'],
            ...(includeVillages?[['villages','Villages plundered']]:[]),['rank','World rank']
        ];
    }

    // Share choices for the lifetime of the panel. Each chart redraws from its
    // own readings and stops listening when its existing read controller closes.
    function playerChartControls(window,controls,{add,prefix,metrics,selection,signal,draw}){
        const events=selection.events??new window.EventTarget();
        function select(name,options,fallback){
            const input=add(controls,'select');
            input.dataset.field=prefix+'-'+name;
            input.setAttribute('aria-label',(prefix==='history'?'Chart ':'Comparison ')+name);
            for(const [key,label] of options)add(input,'option',label).value=String(key);
            // A snapshot without villages must not erase the remembered metric.
            function restore(){
                input.value=selection[name]??fallback;
                if(input.selectedIndex<0)input.value=fallback;
            }
            restore();
            input.addEventListener('change',()=>{
                selection[name]=input.value;
                events.dispatchEvent(new window.Event(name));
            },{signal});
            events.addEventListener(name,()=>{restore();draw();},{signal});
            return input;
        }
        const metric=select('metric',metrics,'points');
        const range=select('range',[[1,'24 hours'],[7,'7 days'],[30,'30 days']],'1');
        return {metric,range};
    }

    // A lower world rank is an improvement. Missing scores never count as zero.
    function showPlayerChartChange(node,key,from,to,missing=''){
        const rank=key==='rank';
        const change=from==null||to==null?null:rank?from-to:to-from;
        node.dataset.sign=change>0?'gain':change<0?'loss':'';
        node.textContent=change===null?missing:rank&&change!==0?
            (change>0?'↑':'↓')+Math.abs(change).toLocaleString():
            (change>0?'+':'')+change.toLocaleString();
    }
    // Source: src/shared/player-history.js
    // The expansion lives inside the responsive ranking table. Give its nested
    // summary independent table semantics even when the parent stacks its rows.
    function renderPlayerHistory(window,container,{row,model,samples,selection={},signal}) {
        const document=window.document,day=86400000;
        const add=(parent,tag,text,role)=>{
            const element=document.createElement(tag);
            if(text!==undefined)element.textContent=text;
            if(role)element.dataset.role=role;
            parent.append(element);
            return element;
        };
        const scope='#sg-combined-records div[data-role="player-history-body"]';
        add(container,'style',`
${scope} { container:player-details / inline-size; min-width:0; color:#37230f; font:normal 12px/1.35 Verdana,Arial,sans-serif; text-align:left; font-variant-numeric:tabular-nums; }
${scope} .sg-history-grid { display:grid; grid-template-columns:minmax(0,1.12fr) minmax(0,1fr); gap:12px; }
${scope} .sg-history-grid > div { min-width:0; }
${scope} .sg-history-scroll { overflow-x:auto; }
${scope} table { width:100%; table-layout:auto; border-collapse:collapse; border-spacing:0; margin:0; font:inherit; color:inherit; background:#fff6e2; }
${scope} table thead { display:table-header-group; }
${scope} table tbody { display:table-row-group; }
${scope} table tr { display:table-row; border-bottom:1px solid #bb945d70; background:none; }
${scope} table :is(td,th):nth-child(n) { display:table-cell; padding:3px 5px; background:none; text-align:right; position:static; height:auto; line-height:1.32; white-space:nowrap !important; color:inherit; }
${scope} table :is(td,th):first-child { text-align:left; }
${scope} table td::before { display:none; }
${scope} table thead tr { background:#eac887; color:#573412; }
${scope} table th button { background:none; border:0; font:inherit; font-weight:bold; padding:0; color:inherit; text-decoration:underline dotted; text-underline-offset:2px; cursor:pointer; }
${scope} table th button[aria-pressed=true] { text-decoration:underline solid 2px; }
${scope} table tbody th:first-child { font-weight:normal; white-space:normal !important; min-width:5.7em; }
${scope} table tbody tr:nth-child(even) { background:#f7e9c9; }
${scope} table tr[data-selected] { background:#e5e9c9; box-shadow:inset 3px 0 #4e7141; }
${scope} table td[data-days="0"] { font-weight:bold; }
${scope} table td[data-sign="gain"] { color:#236124; }
${scope} table td[data-sign="loss"] { color:#982d21; }
${scope} table tbody td { cursor:help; }
${scope} [data-role=history-baseline] { display:grid; grid-template-columns:max-content 1fr; gap:0 10px; align-items:center; margin-top:5px; font-size:94%; color:#704824; }
${scope} [data-role=history-baseline] strong { grid-row:span 2; }
${scope} .sg-history-plot { display:flex; flex-direction:column; gap:6px; background:#fff8e9; border:1px solid #bb945d99; padding:8px; }
${scope} .sg-history-controls { display:flex; gap:5px; }
${scope} select[data-field=history-metric] { flex:1; min-width:0; font-weight:bold; }
${scope} .sg-history-graphic { display:grid; place-items:center; flex:1; color:#704824; min-height:10em; }
${scope} svg[data-role=history-chart] { display:block; width:100%; max-width:475px; height:auto; cursor:crosshair; touch-action:pan-y; }
${scope} [data-role=history-reading] { display:flex; flex-wrap:wrap; align-items:baseline; gap:2px 8px; justify-content:space-between; border-top:1px solid #bb945d88; padding-top:5px; }
${scope} [data-role=history-reading] strong { color:#325b35; font-size:1.15em; }
${scope} [data-role=history-step]:not(:empty) { margin-left:7px; color:#704824; font-weight:bold; }
${scope} [data-role=history-step][data-sign=gain] { color:#236124; }
${scope} [data-role=history-step][data-sign=loss] { color:#982d21; }
${scope} [data-role=history-step]:not(:empty)::after { content:" vs previous"; font-size:92%; font-weight:normal; color:#704824; }
${scope} .sg-history-hint { color:#704824; font-size:92%; }
@container player-details (max-width:725px) {
    ${scope} .sg-history-grid { grid-template-columns:minmax(0,1fr); gap:8px; }
    ${scope} table :is(td,th):nth-child(n) { padding:3px; font-size:11px; }
}
`);
        const metrics=playerChartMetrics(model.includeVillages);
        const periods=[[1,'24h'],[7,'7d'],[30,'30d']];
        const date=at=>new Date(at).toLocaleString();
        const statistic=key=>PLAYER_SNAPSHOT_SCORES.includes(key);
        const sourceTime=key=>statistic(key)?model.statsLoadedAt:model.loadedAt;
        const field=(record,key)=>validSnapshotScore(record?.[key])&&(key!=='rank'||record[key]>0)?record[key]:null;
        const grid=add(container,'div');grid.className='sg-history-grid';
        const summary=add(grid,'div'),scroll=add(summary,'div');scroll.className='sg-history-scroll';
        const table=add(scroll,'table',undefined,'player-history-overview');
        table.setAttribute('aria-label','Current values and changes from earlier readings');
        const head=add(add(table,'thead'),'tr'),body=add(table,'tbody');
        add(head,'th','Metric').scope='col';
        const evidence=add(summary,'div',undefined,'history-baseline');
        // Select a single date per source and period, as in cache.readHistory.
        // Never silently move a missing player or category to an older date.
        function baseline(time,days,stats){
            if(!time)return null;
            const target=time-days*day;
            return samples.findLast(sample=>sample.valid!==false&&sample.loadedAt<=target&&sample.loadedAt>=target-day&&
                (stats?sample.comparableStats:sample.full));
        }
        const when=source=>source?date(source.loadedAt):'No matching reading';
        const columns=[[0,'Current'],...periods].map(([days,label])=>{
            const header=add(head,'th');header.scope='col';header.dataset.days=String(days);
            const button=add(header,'button',label);button.type='button';
            const records=days?baseline(model.loadedAt,days,false):model.loadedAt&&{loadedAt:model.loadedAt};
            const stats=days?baseline(model.statsLoadedAt,days,true):model.statsLoadedAt&&{loadedAt:model.statsLoadedAt};
            button.setAttribute('aria-label',label+' · Statistics '+when(stats)+' · Records '+when(records));
            return {button,label,days,records,stats};
        });
        let shown;
        function showDates(column){
            if(column===shown)return;
            shown=column;
            for(const item of columns)item.button.setAttribute('aria-pressed',String(item===column));
            evidence.replaceChildren();
            add(evidence,'strong',column.label);
            add(evidence,'span','Statistics · '+when(column.stats));
            add(evidence,'span','Records · '+when(column.records));
        }
        const rows=new Map();
        for(const [key,label] of metrics){
            const tr=add(body,'tr');tr.dataset.metric=key;rows.set(key,tr);
            add(tr,'th',label).scope='row';
            const current=field(row,key);
            for(const {days,records,stats} of columns){
                const prior=field(statistic(key)?stats:records,key);
                let text=current===null?'—':current.toLocaleString(),delta;
                if(days){
                    text='—';
                    if(current!==null&&prior!==null){
                        delta=key==='rank'?prior-current:current-prior;
                        text=key==='rank'?(delta===0?'=':(delta>0?'↑':'↓')+Math.abs(delta).toLocaleString()):
                            (delta>0?'+':'')+delta.toLocaleString();
                    }
                }
                const cell=add(tr,'td',text);cell.dataset.days=String(days);
                if(delta)cell.dataset.sign=delta>0?'gain':'loss';
            }
        }
        function inspectDates(event){
            const cell=event.target.closest('td[data-days], th[data-days]');
            if(cell)showDates(columns[cell.cellIndex-1]);
        }
        for(const type of ['pointerover','focusin','click'])table.addEventListener(type,inspectDates);

        const plot=add(grid,'div');plot.className='sg-history-plot';
        const controls=add(plot,'div');controls.className='sg-history-controls';
        const {metric,range}=playerChartControls(window,controls,{
            add,prefix:'history',metrics,selection,signal,draw
        });
        const graphic=add(plot,'div');graphic.className='sg-history-graphic';
        const reading=add(plot,'div',undefined,'history-reading');
        const hint=add(plot,'div');hint.className='sg-history-hint';
        function svgElement(parent,tag,attributes,text){
            const element=document.createElementNS('http://www.w3.org/2000/svg',tag);
            for(const [key,value] of Object.entries(attributes))element.setAttribute(key,String(value));
            if(text!==undefined)element.textContent=text;
            parent.append(element);
            return element;
        }
        function draw(){
            const key=metric.value,label=metric.selectedOptions[0].textContent;
            showDates(columns.find(column=>column.days===Number(range.value)));
            for(const [name,tr] of rows)tr.toggleAttribute('data-selected',name===key);
            graphic.replaceChildren();reading.replaceChildren();hint.textContent='';
            const at=sourceTime(key),end=at||model.loadedAt,cutoff=end-Number(range.value)*day;
            const points=[];
            let gap=true,earlier=false;
            const observe=(time,value,full,saved)=>{
                if(value===null){gap=true;return;}
                points.push({time,value,full,saved,gap});gap=false;
            };
            for(const sample of samples){
                if(sample.loadedAt>=end||(!statistic(key)&&!sample.full))continue;
                const value=sample.valid===false?null:field(sample,key);
                if(sample.loadedAt<cutoff){
                    if(value!==null)earlier=true;
                    continue;
                }
                observe(sample.loadedAt,value,sample.full,true);
            }
            // The displayed value is authoritative at its own timestamp, including
            // an unsaved full ranking. Quick reads never create new record points.
            if(at)observe(at,field(row,key),at===model.loadedAt,model.saved);
            reading.hidden=!points.length;
            if(!points.length){
                add(graphic,'span','No '+label+' readings in this period.');
                hint.textContent='Try a different metric or time range.';
                return;
            }
            const values=points.map(point=>point.value),min=Math.min(...values),max=Math.max(...values);
            const high=key==='rank'?min:max,low=key==='rank'?max:min;
            const width=360,left=10+Math.max(3,high.toLocaleString().length,low.toLocaleString().length)*7,right=350;
            const top=12,bottom=141;
            const svg=svgElement(graphic,'svg',{viewBox:'0 0 '+width+' 169','data-role':'history-chart',
                role:points.length>1?'slider':'img',tabindex:0,'aria-label':label+' history'});
            const line=(x1,y1,x2,y2,stroke)=>svgElement(svg,'line',{x1,y1,x2,y2,stroke});
            const text=(x,y,anchor,label)=>svgElement(svg,'text',{x,y,fill:'#704824','text-anchor':anchor,'font-size':11},label);
            const result=add(reading,'span'),value=add(result,'strong');
            const step=add(result,'span',undefined,'history-step'),details=add(reading,'span');
            function describe(index){
                const point=points[index];
                value.textContent=point.value.toLocaleString();
                showPlayerChartChange(step,key,point.gap?null:points[index-1].value,point.value);
                details.textContent=date(point.time)+' · '+(!point.saved?'Unsaved':point.full?'Full':'Quick');
                const change=step.textContent?' · '+step.textContent+' since previous reading':'';
                return label+' '+value.textContent+change+' · '+details.textContent;
            }
            // A single observation has no time span or change to plot. Keep
            // just the measured value, without a line, cursor or invented zero.
            if(points.length===1){
                const first=points[0],title=earlier?'Only reading in range':'Starting point';
                svg.setAttribute('aria-label',title+' · '+describe(0));
                svg.style.cursor='default';
                svgElement(svg,'circle',{cx:20,cy:84,r:5,fill:'#487341','data-at':first.time,'data-index':0});
                const caption=text(36,78,'start',title);
                caption.setAttribute('font-weight','bold');
                const amount=text(36,98,'start',label+' · '+value.textContent);
                amount.setAttribute('font-size','15');
                amount.setAttribute('fill','#325b35');
                hint.textContent='One reading in this period. '+(earlier?'Try a longer range.':'A second reading will show the change.');
                return;
            }
            // Use the first observed time within the selected range as the origin.
            const start=points[0].time;
            const height=value=>max===min?(top+bottom)/2:top+(high-value)/(high-low)*(bottom-top);
            const ticks=[high,low];
            if(max-min>=2)ticks.push(min+Math.floor((max-min)/2));
            for(const value of new Set(ticks)){
                const y=height(value);
                line(left,y,right,y,'#d7bd89');
                text(left-6,y+4,'end',value.toLocaleString());
            }
            const stamp=time=>new Date(time).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
            text(left,162,'start',stamp(start));text(right,162,'end',stamp(end));
            const path=points.map(point=>{
                point.x=left+(point.time-start)/(end-start)*(right-left);
                point.y=height(point.value);
                return (point.gap?'M':'L')+point.x.toFixed(2)+' '+point.y.toFixed(2);
            }).join(' ');
            svgElement(svg,'path',{d:path,stroke:'#487341','stroke-width':2,'stroke-linejoin':'round',fill:'none'});
            const guide=line(left,top,left,bottom,'#a1783c');guide.setAttribute('stroke-dasharray','3 3');
            points.forEach((point,index)=>svgElement(svg,'circle',{cx:point.x,cy:point.y,r:points.length>60?1.8:3,
                fill:'#487341','data-at':point.time,'data-index':index}));
            const marker=svgElement(svg,'circle',{r:4.5,stroke:'#345928','stroke-width':2,fill:'#fff8e9','pointer-events':'none'});
            let selected;
            function inspect(index){
                if(index===selected)return;
                selected=index;
                const point=points[index];
                guide.setAttribute('x1',point.x);guide.setAttribute('x2',point.x);
                marker.setAttribute('cx',point.x);marker.setAttribute('cy',point.y);
                svg.setAttribute('aria-valuenow',index+1);
                svg.setAttribute('aria-valuetext',describe(index));
            }
            hint.textContent=points.length+' readings · Hover, tap or use ← and →.';
            svg.setAttribute('aria-valuemin',1);svg.setAttribute('aria-valuemax',points.length);
            svg.addEventListener('keydown',event=>{
                const next={ArrowLeft:selected-1,ArrowDown:selected-1,ArrowRight:selected+1,ArrowUp:selected+1,
                    Home:0,End:points.length-1};
                if(!Object.hasOwn(next,event.key))return;
                event.preventDefault();
                inspect(Math.max(0,Math.min(points.length-1,next[event.key])));
            });
            function pointAt(event){
                if(event.target.dataset.index!==undefined)return inspect(Number(event.target.dataset.index));
                const box=svg.getBoundingClientRect();
                if(!box.width)return;
                const x=(event.clientX-box.left)*width/box.width;
                let nearest=0;
                for(let i=1;i<points.length;i++){
                    if(Math.abs(x-points[i].x)<Math.abs(x-points[nearest].x))nearest=i;
                }
                inspect(nearest);
            }
            svg.addEventListener('pointermove',pointAt);
            svg.addEventListener('click',pointAt);
            inspect(points.length-1);
        }
        draw();
    }
    // Source: src/shared/player-details.js
    // Row elements are reused across pages. Keep the expansion separate so
    // neither the chart nor an in-flight lookup can follow a detached row.
    function createPlayerDetails(window,add,cache,base,getModel,selection){
        const document=window.document;
        let active;
        function close(focus=false){
            if(!active)return;
            const {controller,button,tr}=active;
            active=null;
            controller.abort();
            button.setAttribute('aria-expanded','false');
            button.removeAttribute('aria-controls');
            tr.remove();
            if(focus)button.focus({preventScroll:true});
        }
        function escape(event){
            if(event.key==='Escape'&&active){
                event.stopPropagation();
                close(true);
            }
        }
        async function toggle(button,id){
            const same=active?.button===button;
            close();
            const model=getModel();
            if(same||!model?.complete||!button.isConnected)return;
            // Distance sorting replaces rank with a position in the filtered list.
            const row=model.rows.find(player=>player.id===id);
            if(!row)return;
            const parent=button.closest('tr'),tr=document.createElement('tr');
            tr.dataset.role='player-history';
            tr.id='sg-player-history';
            const cell=add('td',undefined,tr);
            cell.colSpan=Array.from(parent.cells).filter(cell=>!cell.hidden).length;
            const heading=add('div',undefined,cell);
            heading.dataset.role='player-history-heading';
            add('strong','Player history · '+row.name,heading);
            const dismiss=add('button','Close history',heading);
            dismiss.type='button';dismiss.dataset.action='close-player-history';
            dismiss.onclick=()=>close(true);
            tr.onkeydown=escape;
            const body=add('div','Reading local history…',cell);
            body.dataset.role='player-history-body';
            parent.after(tr);
            button.setAttribute('aria-controls',tr.id);
            button.setAttribute('aria-expanded','true');
            const controller=new window.AbortController();
            active={controller,button,tr};
            let samples;
            try{
                samples=await cache.readPlayerHistory(base,{id,includeVillages:model.includeVillages,
                    fullLoadedAt:model.loadedAt,statsLoadedAt:model.statsLoadedAt,currentRows:model.rows,signal:controller.signal});
            }catch{
                if(!controller.signal.aborted)body.textContent='Could not read local history. Close and reopen this row to retry.';
                return;
            }
            if(controller.signal.aborted||!tr.isConnected||model!==getModel())return;
            body.replaceChildren();
            renderPlayerHistory(window,body,{row,model,samples,selection,signal:controller.signal});
        }
        function attach(cell,row){
            cell.classList.add('sg-player');
            const button=add('button',undefined,cell);
            button.className='';button.type='button';button.dataset.action='player-history';
            button.title='Player history for '+row.name;
            button.setAttribute('aria-label',button.title);
            button.setAttribute('aria-expanded','false');
            const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
            svg.setAttribute('viewBox','0 0 16 16');
            svg.setAttribute('aria-hidden','true');
            path.setAttribute('d','M1.5 2v12H15 M4 10l3-4 3 2 4-5');
            path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');
            path.setAttribute('stroke-width','1.65');path.setAttribute('stroke-linejoin','round');
            svg.append(path);button.append(svg);cell.prepend(button);
            button.onclick=()=>toggle(button,row.id);
            button.onkeydown=escape;
        }
        return {attach,close};
    }
    // Source: src/shared/favorites.js
    // localStorage is origin-scoped. Both editions use one list of player IDs
    // per world and viewer, independent of rankings and the current village.
    function createFavorites(window,world,onChange) {
        const valid=id=>typeof id==='string'&&/^[1-9]\d{0,29}$/.test(id);
        const asId=id=>Number.isSafeInteger(id)?String(id):id;
        const viewer=asId(window.game_data?.player?.id),initialWorld=window.game_data?.world;
        let href=window.location.href;
        const page=new URL(href),sitter=page.searchParams.get('t');
        const expected=/^[a-z0-9_-]{1,40}$/i.test(initialWorld||'')?initialWorld:page.hostname;
        const key='sg-combined-records:favorites:v1:'+world+':'+viewer;
        let storage,disposed=false,ids=new Set();
        function stopSync(){
            storage=null;
            window.removeEventListener('storage',sync);
        }
        function dispose(){
            disposed=true;
            ids.clear();
            stopSync();
        }
        function active(){
            if(disposed)return false;
            if(window.game_data?.world!==initialWorld||asId(window.game_data?.player?.id)!==viewer)dispose();
            if(href!==window.location.href){
                href=window.location.href;
                const current=new URL(href);
                if(current.origin!==page.origin||current.searchParams.get('t')!==sitter)dispose();
            }
            return !disposed;
        }
        function read(){
            let raw;
            try{raw=storage.getItem(key);}
            catch{stopSync();return;}
            let values;
            try{values=raw&&JSON.parse(raw);}catch{/* Ignore malformed preferences. */}
            ids=new Set(Array.isArray(values)?values.filter(valid):[]);
        }
        function sync(event){
            if(!storage||(event.key!==null&&event.key!==key)||!active())return;
            // Delayed notifications may describe an already superseded list.
            const before=ids;
            read();
            if(!storage||ids.size!==before.size||[...ids].some(id=>!before.has(id)))onChange?.();
        }
        function toggle(value){
            const id=asId(value);
            if(!active()||!valid(id))return false;
            // Preserve the intent of the visible star and any other players
            // added in a second tab before its storage event reached this one.
            const add=!ids.has(id);
            if(storage)read();
            if(add)ids.add(id);else ids.delete(id);
            if(storage){
                try{
                    if(ids.size)storage.setItem(key,JSON.stringify([...ids]));
                    else storage.removeItem(key);
                }catch{stopSync();}
            }
            return add;
        }
        if(valid(viewer)&&world===expected&&sitter===null&&/^https?:$/.test(page.protocol)){
            try{storage=window.localStorage;}catch{/* The panel can still use its own list. */}
            if(storage)read();
            if(storage)window.addEventListener('storage',sync);
        }
        return {
            has:id=>active()&&ids.has(asId(id)),
            ids:()=>active()?[...ids]:[],
            memoryOnly:()=>!active()||!storage,
            toggle,dispose
        };
    }
    // Source: src/shared/player-comparison.js
    // Each cursor position represents a real observation shared by the selected players.
    function renderPlayerComparison(window,container,{rows,model,histories,selection={},signal}) {
        const document=window.document;
        function add(parent,tag,text,role){
            const node=document.createElement(tag);
            if(text!==undefined)node.textContent=text;
            if(role)node.dataset.role=role;
            parent.append(node);
            return node;
        }
        const scope='#sg-combined-records div[data-role="player-comparison-body"]';
        add(container,'style',`
${scope} { container:sg-comparison / inline-size; min-width:0; color:#37230f; font:normal 12px/1.35 Verdana,Arial,sans-serif; text-align:left; font-variant-numeric:tabular-nums; }
${scope} [data-role=comparison-controls] { display:flex; flex-wrap:wrap; align-items:center; gap:5px; margin-bottom:6px; }
${scope} select[data-field=comparison-metric] { min-width:0; font-weight:bold; }
${scope} [data-role=comparison-hint] { margin-left:auto; color:#704824; font-size:93%; }
${scope} [data-role=comparison-grid] { display:grid; grid-template-columns:minmax(0,1.12fr) minmax(0,1fr); gap:8px; align-items:start; }
${scope} [data-role=comparison-grid] > div { min-width:0; }
${scope} [data-role=comparison-plot] { background:#fff8e9; border:1px solid #bb945d99; padding:4px; display:grid; place-items:center; }
${scope} svg { display:block; width:100%; max-width:540px; height:auto; }
${scope} svg[role=slider] { cursor:crosshair; touch-action:pan-y; }
${scope} [data-role=comparison-reading] { display:flex; flex-wrap:wrap; gap:2px 12px; color:#704824; margin-bottom:5px; font-size:94%; }
${scope} table { width:100%; border-collapse:collapse; margin:0; font:inherit; color:inherit; background:#fff6e2; }
${scope} :is(th,td) { background:none; color:inherit; text-align:right; padding:4px; white-space:nowrap; }
${scope} th:first-child { text-align:left; white-space:normal; overflow-wrap:anywhere; }
${scope} thead tr { background:#eac887; color:#573412; }
${scope} tbody tr { border-bottom:1px solid #bb945d70; }
${scope} tbody tr:nth-child(even) { background:#f7e9c9; }
${scope} tbody th { min-width:6em; }
${scope} button { display:flex; align-items:center; gap:5px; padding:0; border:0; box-shadow:none; background:none; color:inherit; font:inherit; text-align:left; cursor:pointer; white-space:normal; overflow-wrap:anywhere; text-decoration:underline dotted; text-underline-offset:2px; }
${scope} button:is(:hover,[aria-pressed=true]) { text-decoration:underline; }
${scope} button span { flex:none; width:1.55em; line-height:1.55; border-radius:50%; color:white; text-align:center; }
${scope} [data-role=comparison-latest] { font-weight:bold; }
${scope} [data-role=comparison-step] { display:block; font-size:90%; min-height:1.35em; }
${scope} [data-sign=gain] { color:#236124; }
${scope} [data-sign=loss] { color:#982d21; }
@container sg-comparison (max-width:760px) {
    ${scope} [data-role=comparison-grid] { grid-template-columns:minmax(0,1fr); }
    ${scope} [data-role=comparison-hint] { margin:0; }
    ${scope} :is(th,td) { font-size:11px; padding:3px; }
    ${scope} tbody th { min-width:5em; }
    ${scope} svg text { font-size:13px; }
}
`);
        const controls=add(container,'div',undefined,'comparison-controls');
        const {metric,range}=playerChartControls(window,controls,{
            add,prefix:'comparison',metrics:playerChartMetrics(model.includeVillages),selection,signal,draw
        });
        const hint=add(controls,'span',undefined,'comparison-hint');
        const grid=add(container,'div',undefined,'comparison-grid');
        const seriesColors=['#35642d','#265c9a','#a64021','#734083','#85600c'];
        const format=value=>value==null?'—':value.toLocaleString();
        const date=time=>new Date(time).toLocaleString();
        function draw(){
            grid.replaceChildren();
            const key=metric.value,label=metric.selectedOptions[0].textContent;
            const score=PLAYER_SNAPSHOT_SCORES.includes(key),rank=key==='rank';
            const current=score?model.statsLoadedAt:model.loadedAt,end=current||model.loadedAt;
            const cutoff=end-Number(range.value)*86400000;
            const value=row=>validSnapshotScore(row[key])&&(!rank||row[key]>0)?row[key]:null;
            const times=new Set();
            const series=rows.map((row,index)=>{
                const values=new Map();
                for(const sample of histories.get(String(row.id))||[]){
                    if(sample.loadedAt<cutoff||sample.loadedAt>=end||(!score&&!sample.full))continue;
                    times.add(sample.loadedAt);
                    values.set(sample.loadedAt,sample.valid===false?null:value(sample));
                }
                // The displayed row wins over a saved copy at the same timestamp.
                if(current){times.add(current);values.set(current,value(row));}
                return {row,values,index,color:seriesColors[index],latest:values.get(current)};
            });
            const timeline=[...times].sort((a,b)=>a-b);
            const readings=timeline.filter(time=>series.some(item=>item.values.get(time)!=null));
            if(!readings.length){
                hint.textContent='Try a different metric or time range.';
                add(grid,'div','No '+label+' readings in this period.');
                return;
            }
            const single=readings.length===1,start=readings[0],compare=start!==current;
            hint.textContent=single?'One reading in this period.':'Hover, tap or use ← and →. Changes below Selected are from the previous point.';
            const plot=add(grid,'div',undefined,'comparison-plot'),details=add(grid,'div');
            const dates=add(details,'div',undefined,'comparison-reading');
            const selectedDate=compare?add(dates,'span'):null;
            add(dates,'span',current?'Latest · '+date(current)+(model.saved?'':' · Unsaved'):'Latest unavailable');
            const scroll=add(details,'div');scroll.style.overflowX='auto';
            const table=add(scroll,'table',undefined,'comparison-legend');
            table.setAttribute('aria-label',label+' by player');
            const header=add(add(table,'thead'),'tr'),body=add(table,'tbody');
            for(const caption of compare?['Player','Selected','Latest','To latest']:['Player','Latest'])add(header,'th',caption).scope='col';
            function shape(parent,tag,attributes,text){
                const element=document.createElementNS('http://www.w3.org/2000/svg',tag);
                for(const [name,value] of Object.entries(attributes))element.setAttribute(name,String(value));
                if(text!==undefined)element.textContent=text;
                parent.append(element);
                return element;
            }
            const values=series.flatMap(item=>[...item.values.values()].filter(v=>v!=null));
            const min=Math.min(...values),max=Math.max(...values);
            const high=rank?min:max,low=rank?max:min;
            const width=400,left=10+Math.max(3,format(high).length,format(low).length)*8,right=390,top=12,bottom=single?92:147;
            const x=time=>left+(time-start)/(end-start)*(right-left);
            const y=value=>high===low?(top+bottom)/2:top+(high-value)/(high-low)*(bottom-top);
            const svg=shape(plot,'svg',{viewBox:'0 0 '+width+' '+(bottom+30),'data-role':'comparison-chart',
                role:single?'img':'slider','aria-label':label+' comparison',tabindex:0});
            const text=(x,y,anchor,label)=>shape(svg,'text',{x,y,fill:'#704824','text-anchor':anchor,'font-size':12},label);
            for(const value of new Set([high,low,min+Math.floor((max-min)/2)])){
                shape(svg,'line',{x1:left,x2:right,y1:y(value),y2:y(value),stroke:'#d7bd89'});
                text(left-6,y(value)+4,'end',format(value));
            }
            if(!single){
                const stamp=time=>new Date(time).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
                text(left,bottom+23,'start',stamp(start));text(right,bottom+23,'end',stamp(end));
            }
            const guide=single?null:shape(svg,'line',{y1:top,y2:bottom,stroke:'#92652d','stroke-dasharray':'3 3'});
            let highlighted;
            function highlight(item){
                highlighted=highlighted===item?null:item;
                for(const other of series){
                    other.button.setAttribute('aria-pressed',String(other===highlighted));
                    other.group.setAttribute('opacity',!highlighted||highlighted===other?1:.22);
                }
                if(highlighted)svg.append(highlighted.group);
            }
            for(const item of series){
                const {row,values,index,color,latest}=item;
                const tr=add(body,'tr');tr.dataset.player=row.id;
                const th=add(tr,'th');th.scope='row';
                const button=item.button=add(th,'button');button.type='button';
                button.title='Highlight this player';button.setAttribute('aria-label','Highlight '+row.name);
                button.setAttribute('aria-pressed','false');
                add(button,'span',index+1).style.backgroundColor=color;
                button.append(row.name);button.onclick=()=>highlight(item);
                if(compare){
                    const cell=add(tr,'td');
                    item.reading=add(cell,'span');
                    if(!single)item.step=add(cell,'small',undefined,'comparison-step');
                }
                add(tr,'td',format(latest),'comparison-latest');
                if(compare)item.change=add(tr,'td');
                const group=item.group=shape(svg,'g',{'data-player':row.id,fill:color});
                // Without a time interval, separate tied players by legend number.
                const slot=left+(index+.5)*(right-left)/series.length;
                if(single)text(slot,bottom+21,'middle',index+1).setAttribute('fill',color);
                let gap=true;
                const path=[],points=[];
                for(const time of timeline){
                    const value=values.get(time);
                    if(value==null){gap=true;continue;}
                    const cx=single?slot:x(time),cy=y(value);
                    path.push((gap?'M':'L')+cx.toFixed(2)+' '+cy.toFixed(2));
                    points.push({cx,cy,'data-at':time});
                    gap=false;
                }
                if(path.some(part=>part.startsWith('L')))shape(group,'path',{d:path.join(' '),fill:'none',stroke:color,
                    'stroke-linejoin':'round','stroke-width':2,'stroke-dasharray':['none','7 3','3 2','9 3 2 3','2 3'][index]});
                for(const point of points)shape(group,'circle',{...point,r:single?5:points.length>60?1.6:2.7});
                if(!single)item.marker=shape(group,'circle',{r:4.5,stroke:color,'stroke-width':2,fill:'#fff8e9','pointer-events':'none'});
            }
            let selected;
            function inspect(index){
                if(index===selected)return;
                selected=index;
                const time=readings[index],description=[label,date(time)];
                // Use the unfiltered timeline so even a gap shared by every player breaks the comparison.
                const previous=timeline[timeline.indexOf(time)-1];
                if(selectedDate)selectedDate.textContent='Selected · '+date(time);
                if(guide){guide.setAttribute('x1',x(time));guide.setAttribute('x2',x(time));}
                for(const item of series){
                    const value=item.values.get(time),latest=item.latest;
                    description.push(item.row.name+' '+format(value));
                    if(item.marker){
                        item.marker.setAttribute('visibility',value==null?'hidden':'visible');
                        if(value!=null){item.marker.setAttribute('cx',x(time));item.marker.setAttribute('cy',y(value));}
                    }
                    if(!compare)continue;
                    item.reading.textContent=format(value);
                    if(item.step){
                        showPlayerChartChange(item.step,key,item.values.get(previous),value);
                        if(item.step.textContent)description.push(item.step.textContent+' since previous reading');
                    }
                    showPlayerChartChange(item.change,key,value,time===current?null:latest,'—');
                }
                if(single)svg.setAttribute('aria-label',description.join(' · '));
                else{
                    svg.setAttribute('aria-valuenow',index+1);
                    svg.setAttribute('aria-valuetext',description.join(' · '));
                }
            }
            inspect(0);
            if(single)return;
            svg.setAttribute('aria-valuemin',1);svg.setAttribute('aria-valuemax',readings.length);
            svg.addEventListener('keydown',event=>{
                const move={ArrowLeft:selected-1,ArrowDown:selected-1,ArrowRight:selected+1,ArrowUp:selected+1,Home:0,End:readings.length-1};
                if(!Object.hasOwn(move,event.key))return;
                event.preventDefault();
                inspect(Math.max(0,Math.min(readings.length-1,move[event.key])));
            });
            function pointAt(event){
                if(event.target.dataset.at)return inspect(readings.indexOf(Number(event.target.dataset.at)));
                const box=svg.getBoundingClientRect();
                if(!box.width)return;
                const position=(event.clientX-box.left)*width/box.width;
                let nearest=0;
                for(let i=1;i<readings.length;i++){
                    if(Math.abs(x(readings[i])-position)<Math.abs(x(readings[nearest])-position))nearest=i;
                }
                inspect(nearest);
            }
            svg.addEventListener('pointermove',pointAt);
            svg.addEventListener('click',pointAt);
        }
        draw();
    }
    // Source: src/shared/player-tools.js
    // The ordering uses the same deltas as the ranking, even when the most
    // recent statistics were collected separately from the resource records.
    function byBiggestGains(rows,model,key){
        const changes=PLAYER_SNAPSHOT_SCORES.includes(key)?model.scoreChanges:model.changes?.players;
        const values=rows.map(row=>{
            const delta=changes?.get(row.id)?.[key+'Delta'];
            return {row,value:Number.isSafeInteger(delta)?delta:null};
        });
        values.sort((a,b)=>a.value===b.value?0:a.value===null?1:b.value===null?-1:b.value-a.value);
        return {rows:values.map(item=>item.row),count:values.filter(item=>item.value!==null).length};
    }

    function createPlayerTools(window,add,{parent,comparisonMeta,cache,base,world,selection,checkContext,redraw,favoritesChanged,toggleFavorites,refit}){
        const block=add('div',undefined,parent);block.dataset.role='player-tools';block.hidden=true;
        comparisonMeta.before(block);
        const bar=add('div',undefined,block);bar.dataset.role='player-toolbar';
        const label=add('label','Biggest gains ',bar);
        const gains=add('select',undefined,label);gains.dataset.field='gains';
        for(const [key,text] of [['','Off'],['points','Points'],['oda','ODA'],['odd','ODD'],['ods','ODS'],['odTotal','OD total'],
            ['total','Combined record'],['loot','Plundered record'],['scavenge','Scavenged record'],['villages','Villages plundered']]){
            add('option',text,gains).value=key;
        }
        gains.onchange=redraw;
        const status=add('span',undefined,comparisonMeta);status.dataset.role='gains-status';status.setAttribute('role','status');
        const favoriteInfo=action(bar,'toggle-favorites',undefined,()=>{
            if(checkContext())toggleFavorites();
        });
        favoriteInfo.className='';favoriteInfo.dataset.role='favorites-info';
        function action(parent,key,text,run){
            const button=add('button',text,parent);button.type='button';button.dataset.action=key;button.onclick=run;
            return button;
        }
        const compare=action(bar,'compare-players','Compare players',()=>{
            if(!checkContext())return;
            selecting=!selecting;
            if(!selecting){chosen.clear();hideGraph();}
            updateControls();refit();
        });
        const tray=add('div',undefined,block);tray.dataset.role='compare-selection';tray.hidden=true;
        const counter=add('strong',undefined,tray);counter.setAttribute('aria-live','polite');
        const chips=add('div',undefined,tray);chips.dataset.role='compare-chips';
        const me=String(window.game_data?.player?.id??'');
        const addMe=action(tray,'compare-self','Add me',()=>selectPlayer(me,true));
        const clear=action(tray,'clear-comparison','Clear',()=>{chosen.clear();hideGraph();updateControls();});
        const show=action(tray,'show-comparison','Show graph',()=>{
            if(!checkContext())return;
            if(graph.hidden)loadGraph();else hideGraph();
        });
        const graph=add('div',undefined,block);graph.dataset.role='player-comparison-body';graph.hidden=true;
        graph.id='sg-player-comparison';show.setAttribute('aria-controls',graph.id);
        const chosen=new Set();
        let selecting=false,controller,model,expired=false,roster=new Map(),stars=new Set();
        const favorites=createFavorites(window,world,()=>{
            if(!expired&&checkContext())syncFavorites();
        });
        function syncFavorites(){
            stars=new Set(favorites.ids());
            updateFavoriteInfo();
            syncRows(parent);
            favoritesChanged();
        }
        function updateFavoriteInfo(){
            favoriteInfo.textContent=stars.size+' favorite'+(stars.size===1?'':'s')+
                (favorites.memoryOnly()?' · this panel only':'');
        }
        function hideGraph(){
            controller?.abort();controller=null;
            graph.hidden=true;graph.replaceChildren();
            show.setAttribute('aria-expanded','false');show.textContent='Show graph';
        }
        async function loadGraph(){
            hideGraph();
            if(chosen.size<2||block.hidden||!selecting)return;
            const source=model,ids=[...chosen],rows=ids.map(id=>roster.get(id));
            const run=new window.AbortController();controller=run;
            show.textContent='Hide graph';show.setAttribute('aria-expanded','true');
            graph.hidden=false;graph.textContent='Reading saved player history…';
            try{
                const histories=await cache.readPlayersHistory(base,{ids,includeVillages:source.includeVillages,
                    fullLoadedAt:source.loadedAt,statsLoadedAt:source.statsLoadedAt,currentRows:source.rows,signal:run.signal});
                if(run.signal.aborted||!graph.isConnected||source!==model||!checkContext())return;
                graph.replaceChildren();
                renderPlayerComparison(window,graph,{rows,model:source,histories,selection,signal:run.signal});
            }catch{
                if(run.signal.aborted||!graph.isConnected)return;
                graph.textContent='Could not read saved history. ';
                action(graph,'retry-comparison','Retry',()=>{if(checkContext())loadGraph();});
            }
        }
        function selectPlayer(id,checked){
            if(!checkContext()||!roster.has(id))return;
            if(!checked)chosen.delete(id);
            else if(chosen.size<5)chosen.add(id);
            const open=!graph.hidden;
            updateControls();
            if(open)loadGraph();
        }
        function syncRows(root){
            for(const button of root.querySelectorAll('[data-action="favorite"]')){
                const active=stars.has(button.dataset.id);
                button.setAttribute('aria-pressed',String(active));
            }
            for(const input of root.querySelectorAll('[data-field="compare-player"]')){
                input.hidden=!selecting;
                input.parentElement.classList.toggle('sg-comparing',selecting);
                input.checked=chosen.has(input.dataset.id);
                input.disabled=!input.checked&&chosen.size>=5;
            }
        }
        function updateControls(){
            compare.textContent=selecting?'Exit comparison':'Compare players';
            compare.setAttribute('aria-expanded',String(selecting));
            tray.hidden=!selecting;
            counter.textContent=chosen.size+'/5';
            chips.replaceChildren();
            if(!chosen.size)chips.textContent='Select 2–5 players in the Rank column, across pages or views.';
            for(const id of chosen){
                const name=roster.get(id).name;
                const chip=action(chips,'remove-player',name+' ×',()=>selectPlayer(id,false));
                chip.setAttribute('aria-label','Remove '+name+' from comparison');
            }
            addMe.hidden=!roster.has(me)||chosen.has(me);
            addMe.disabled=chosen.size>=5;
            clear.hidden=!chosen.size;show.disabled=chosen.size<2;
            show.setAttribute('aria-expanded',String(!graph.hidden));
            syncRows(parent);
        }
        function attach(rankCell,row){
            if(expired)return;
            rankCell.classList.add('sg-player-rank');
            const button=action(rankCell,'favorite',undefined,()=>{
                if(!checkContext())return;
                favorites.toggle(row.id);
                syncFavorites();
            });
            button.className='';button.dataset.id=row.id;
            button.setAttribute('aria-label','Favorite '+row.name);
            button.title='Toggle favorite for '+row.name;
            const input=add('input',undefined,rankCell);
            input.type='checkbox';input.dataset.field='compare-player';input.dataset.id=row.id;
            input.setAttribute('aria-label','Compare '+row.name);
            input.onchange=()=>selectPlayer(row.id,input.checked);
        }
        function update(source,view,identityExpired){
            if(identityExpired&&!expired)dispose();
            const changed=source!==model;
            const wasOpen=!graph.hidden,wasHidden=block.hidden;
            const complete=!expired&&source?.complete===true;
            block.hidden=!complete||view==='tribes';
            if(changed){
                model=source;
                // Only a complete roster can establish that a selected player left.
                if(complete){
                    roster=new Map(source.rows.map(row=>[row.id,row]));
                    for(const id of chosen)if(!roster.has(id))chosen.delete(id);
                }
            }
            // Favorites also filters partial rows when the toolbar is hidden.
            if(!expired&&(view==='favorites'||!block.hidden))stars=new Set(favorites.ids());
            if(block.hidden){status.textContent='';if(wasOpen)hideGraph();return;}
            const villages=gains.querySelector('[value="villages"]');
            villages.disabled=!model.includeVillages;
            if(villages.disabled&&gains.value==='villages')gains.value='';
            if(!gains.value)status.textContent='';
            updateFavoriteInfo();
            favoriteInfo.setAttribute('aria-pressed',String(view==='favorites'));
            favoriteInfo.setAttribute('aria-label',view==='favorites'?'Show all players':'Show favorites');
            if(changed||wasHidden)updateControls();
            if(wasOpen&&changed)loadGraph();
        }
        function order(rows,state,columns){
            if(block.hidden||!gains.value)return columns.apply(rows,state);
            const result=byBiggestGains(columns.filterRows(rows,state.filters),model,gains.value);
            status.textContent=model.comparisonText==='Reading history…'?'Reading history…':
                !result.rows.length?'':!result.count?'No comparable scores for this period.':
                result.count.toLocaleString()+' compared · highest change first';
            return result.rows;
        }
        function dispose(){
            expired=true;favorites.dispose();stars.clear();chosen.clear();roster.clear();
            selecting=false;chips.replaceChildren();favoriteInfo.textContent='';block.hidden=true;hideGraph();
        }
        return {attach,syncRows,update,order,dispose,filter:rows=>rows.filter(row=>stars.has(row.id)),
            gain:()=>block.hidden?'':gains.value,resetGain:()=>{gains.value='';}};
    }
    // Source: src/shared/tribe-performance.js
    // Group one public roster once, including players outside the record ranking.
    // Unknown snapshots are distinct from a known roster with no members of a tribe.
    function groupTribeRoster(snapshot){
        if(!Array.isArray(snapshot?.roster))return null;
        const groups=new Map(),seen=new Set();
        for(const row of snapshot.roster){
            if(!Array.isArray(row))return null;
            const [player,tribe]=row;
            if(!continentId(player)||seen.has(player)||tribe!=='0'&&!continentId(tribe))return null;
            seen.add(player);
            if(tribe==='0')continue;
            if(!groups.has(tribe))groups.set(tribe,new Map());
            groups.get(tribe).set(player,row);
        }
        return groups;
    }

    function territoryForMembers(members,positions){
        if(!positions||typeof positions!=='object'||Array.isArray(positions))return null;
        const owned=new Set();
        for(const [id,row] of members){
            const count=row[2];
            if(!validSnapshotScore(count))return null;
            if(!Object.hasOwn(positions,id)){
                if(count===0)continue;
                return null;
            }
            const villages=positions[id];
            // The two public exports may have been produced at different times.
            if(!Array.isArray(villages)||villages.length!==count)return null;
            for(const position of villages){
                if(!validPosition(position)||owned.has(position))return null;
                owned.add(position);
            }
        }
        return owned;
    }

    function summarizeTribe(current,previous,positions,priorPositions){
        const members=current?.size??null,priorMembers=previous?.size??null;
        const comparable=Boolean(current&&previous);
        const joined=comparable?[]:null,left=comparable?[]:null,stayed=comparable?[]:null;
        let territory=null;
        if(comparable){
            for(const id of current.keys())(previous.has(id)?stayed:joined).push(id);
            for(const id of previous.keys())if(!current.has(id))left.push(id);
            // Compare tribe-wide ownership so transfers between members cancel.
            const now=territoryForMembers(current,positions),then=territoryForMembers(previous,priorPositions);
            if(now&&then){
                let retained=0;
                for(const position of now)if(then.has(position))retained++;
                territory={gained:now.size-retained,lost:then.size-retained};
            }
        }
        function sum(roster,index){
            if(!roster)return {value:null,count:null};
            let value=0,count=0;
            for(const row of roster.values())if(validSnapshotScore(row[index])){
                if(value!==null)value=row[index]<=Number.MAX_SAFE_INTEGER-value?value+row[index]:null;
                count++;
            }
            return {value:count?value:null,count};
        }
        const metrics={};
        for(const [key,index] of Object.entries({points:3,oda:4,odd:5,ods:6,odTotal:7,owned:2})){
            const {value:now,count}=sum(current,index),{value:then,count:priorCount}=sum(previous,index);
            const complete=now!==null&&then!==null&&count===members&&priorCount===priorMembers;
            // Keep signed changes exact even when large gains and losses cancel.
            let paired=comparable?0:null,change=0n;
            if(stayed)for(const id of stayed){
                const after=current.get(id)[index],before=previous.get(id)[index];
                if(!validSnapshotScore(after)||!validSnapshotScore(before))continue;
                change+=BigInt(after)-BigInt(before);
                paired++;
            }
            const stable=paired&&Number.isSafeInteger(Number(change))?Number(change):null;
            metrics[key]={current:now,previous:then,delta:complete?now-then:null,stable,
                average:stable===null?null:stable/paired,count,priorCount,paired};
        }
        return {members,priorMembers,joined,left,stayed,metrics,territory};
    }

    function tribePerformance(id,current,previous){
        const group=snapshot=>{
            const groups=continentId(id)&&groupTribeRoster(snapshot);
            return groups?groups.get(id)||new Map():null;
        };
        return summarizeTribe(group(current),group(previous),current?.positions,previous?.positions);
    }

    function tribePerformances(current,previous){
        const results=new Map(),groups=groupTribeRoster(current);
        if(!groups)return results;
        const prior=groupTribeRoster(previous);
        for(const [id,members] of groups){
            const before=prior?prior.get(id)||new Map():null;
            results.set(id,summarizeTribe(members,before,current.positions,previous?.positions));
        }
        return results;
    }
    // Source: src/shared/tribe-view.js
    // The exported roster and the resource leaderboard are different populations.
    // Older builds saved only contributors. Never mix those two bases in a delta.
    function tribeReport(base,model,current,previous){
        const reference=model.tribeReference,listed=!current;
        if(listed){
            const limited=rows=>rows.map(row=>[row.id,row.tribe?.id||'0',null,...PLAYER_SNAPSHOT_SCORES.map(key=>row[key]??null)]);
            current={loadedAt:model.statsLoadedAt||model.loadedAt,roster:limited(model.rows)};
            previous=null;
            // A legacy Quick number has no second observation of membership.
            if(reference?.rows&&!(model.statsLoadedAt>model.loadedAt)){
                const rows=reference.scores?overlayScores(reference.rows,reference.scores):reference.rows;
                previous={loadedAt:reference.loadedAt,roster:limited(rows)};
            }
        }
        const names=new Map(),players=new Map();
        for(const rows of [model.previous?.rows,model.rows]){
            if(!rows)continue;
            for(const row of rows){
                if(row.tribe)names.set(row.tribe.id,row.tribe.name);
                players.set(row.id,row.name);
            }
        }
        const rows=[];
        for(const [id,summary] of tribePerformances(current,previous)){
            const {members,metrics}=summary;
            const row={id,name:names.get(id)||'Tribe #'+id,href:gameURL(base,{screen:'info_ally',id}),
                members,summary,stable:metrics.points.stable,average:metrics.points.average};
            for(const [key,metric] of Object.entries(metrics)){
                row[key]=metric.count===members?metric.current:null;
            }
            rows.push(row);
        }
        rows.sort((a,b)=>(b.points??-1)-(a.points??-1)||numericIDs.compare(a.id,b.id));
        rows.forEach((row,i)=>{
            row.rank=row.points==null?null:i&&row.points===rows[i-1].points?rows[i-1].rank:i+1;
        });
        return {rows,listed,players,loadedAt:current.loadedAt,previousAt:previous?.loadedAt,
            unaffiliated:current.roster.filter(row=>row[1]==='0').length};
    }

    function createTribeView(window,add,{parent,before,cache,base,profile,changeView,redraw}){
        const strip=add('div',undefined,parent);strip.dataset.role='tribe-view';strip.hidden=true;
        before.before(strip);
        const tabs=add('div',undefined,strip);tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Tribe table');
        const choices=['Records','Performance'].map((text,index)=>{
            const button=add('button',text,tabs);button.type='button';button.className='';
            button.dataset.action='tribe-'+text.toLowerCase();
            button.onclick=()=>{
                if(selected===index)return;
                if(loaded?.failed||loaded?.readFailed)invalidate();
                selected=index;changeView();
            };
            return button;
        });
        const status=add('span',undefined,strip);status.dataset.role='tribe-status';status.setAttribute('role','status');
        const help=add('details',undefined,strip);
        add('summary','How to read',help);
        add('p','Rank uses total points. The change below Points includes joins and exits. Points Δ (stayed) counts only players in the tribe at both readings. Avg growth divides that change by the number of these players with both scores.',help);
        add('p','Select the arrow beside a tag for details. A fraction shows how many members have scores. Incomplete totals are excluded from sorting and comparisons. A dash means unavailable. Villages are owned positions, including transfers through membership changes. They do not prove conquests.',help);
        let selected=0,expanded,loaded;
        const format=new Intl.NumberFormat(undefined,{maximumFractionDigits:2});
        const number=value=>value==null?'—':format.format(value);
        const signed=value=>(value>0?'+':'')+number(value);
        function amount(node,value){
            node.textContent=signed(value);
            node.dataset.sign=value>0?'gain':value<0?'loss':'';
        }
        function close(focus=false){
            if(!expanded)return;
            expanded.tr.remove();
            expanded.button.setAttribute('aria-expanded','false');
            expanded.button.removeAttribute('aria-controls');
            if(focus)expanded.button.focus({preventScroll:true});
            expanded=null;
        }
        function invalidate(){
            loaded?.controller.abort();loaded=null;
        }
        function update(model,active,period){
            close();
            strip.hidden=!active||!model?.complete;
            if(loaded&&(loaded.model!==model||loaded.period!==period||loaded.snapshot!==model?.tribeSnapshot))invalidate();
            if(strip.hidden){
                if(loaded?.failed||loaded?.readFailed)invalidate();
                return null;
            }
            choices.forEach((button,i)=>button.setAttribute('aria-pressed',String(selected===i)));
            help.hidden=!selected;
            if(!selected){
                status.textContent='Personal records from listed players. Dates may differ.';
                return null;
            }
            if(model.comparisonText==='Reading history…'){
                status.textContent='Reading comparison dates…';
                return {loading:true};
            }
            if(!loaded){
                const controller=new window.AbortController();
                const state=loaded={model,period,controller,snapshot:model.tribeSnapshot};
                const loadedAt=model.statsLoadedAt||model.loadedAt,reference=model.tribeReference;
                async function fetchReport(){
                    let saved;
                    try{
                        saved=await cache.readTribeHistory?.(base,{loadedAt,previousAt:reference?.loadedAt,
                            includeVillages:model.includeVillages,signal:controller.signal});
                    }catch{state.readFailed=true;}
                    if(controller.signal.aborted)return;
                    state.report=tribeReport(base,model,state.snapshot||saved?.current,reference?.tribeSnapshot||saved?.previous);
                    if(!strip.hidden&&selected)redraw();
                }
                fetchReport().catch(()=>{
                    if(controller.signal.aborted)return;
                    state.failed=true;
                    if(!strip.hidden&&selected)status.textContent='Tribe performance unavailable. Reopen to retry.';
                });
            }
            if(!loaded.report){
                status.textContent=loaded.failed?'Tribe performance unavailable. Reopen to retry.':'Reading local tribe history…';
                return {loading:true};
            }
            const result=loaded.report;
            const scope=result.listed?'Listed players only · Full roster unavailable':'Public roster';
            status.textContent=(model.tribeMapUnsaved?'Village history not saved · ':'')+(loaded.readFailed?'Saved tribe data unavailable · ':'')+scope+' · '+new Date(result.loadedAt).toLocaleString()+
                (result.previousAt?'':' · No matching earlier roster');
            return result;
        }
        const headers=[['rank','Rank'],['name','Tribe'],['members','Members'],['owned','Villages'],['points','Points'],
            ['stable','Points Δ (stayed)'],['average','Avg growth'],['oda','ODA'],['odd','ODD'],['ods','ODS'],['odTotal','OD total']];
        function breakdown(button,row){
            const same=expanded?.button===button;
            close();
            if(same||!button.isConnected||!loaded?.report)return;
            const parent=button.closest('tr'),tr=window.document.createElement('tr');
            tr.dataset.role='tribe-breakdown';tr.id='sg-tribe-breakdown';
            const td=add('td',undefined,tr);td.colSpan=Array.from(parent.cells).filter(cell=>!cell.hidden).length;
            const title=add('div',undefined,td);title.className='sg-breakdown-heading';
            add('strong',row.name+' · Member changes',title);
            const dismiss=add('button','Close',title);dismiss.type='button';dismiss.onclick=()=>close(true);
            const {joined,left,stayed,territory,metrics,priorMembers}=row.summary;
            if(stayed){
                const movement=add('div',undefined,td);movement.className='sg-movement';
                for(const [label,ids] of [['Joined',joined],['Left',left]]){
                    const group=add('div',undefined,movement);
                    group.dataset.role='tribe-'+label.toLowerCase();
                    const caption=loaded.report.listed?(label==='Joined'?'New listings':'No longer listed'):label;
                    add('strong',caption+' '+number(ids.length),group);
                    for(const id of ids){
                        const link=add('a',loaded.report.players.get(id)||'Player #'+id,group);
                        link.href=gameURL(profile(),{screen:'info_player',id});
                    }
                }
                const places=territory?number(territory.gained)+' villages gained, '+number(territory.lost)+' lost':
                    'Village gains and losses need two matching maps.';
                add('div',loaded.report.listed?'Only changes to the list of contributors are known.':
                    number(stayed.length)+' stayed · '+number(priorMembers)+' members previously · '+places,td);
            }else add('div','A comparable earlier roster is needed for membership and village changes.',td);
            const grid=add('div',undefined,td);grid.className='sg-tribe-metrics';
            for(const [key,label] of [['points','Points'],['owned','Villages'],['oda','ODA'],['odd','ODD'],['ods','ODS'],['odTotal','OD total']]){
                const metric=metrics[key];
                const line=add('div',undefined,grid);line.dataset.metric=key;
                add('strong',label,line);
                const sum=(value,count,total)=>number(value)+(total&&count&&count<total?' ('+count+'/'+total+')':'');
                for(const [label,text] of [['Previous',sum(metric.previous,metric.priorCount,priorMembers)],
                    ['Current',sum(metric.current,metric.count,row.members)],['Change',signed(metric.delta)],
                    ['Same members',signed(metric.stable)],['Avg growth',signed(metric.average)],['Compared',number(metric.paired)]]){
                    const cell=add('span',undefined,line);add('small',label,cell);
                    const value=add('span',text,cell);
                    if(text.startsWith('+'))value.dataset.sign='gain';
                    if(text.startsWith('-'))value.dataset.sign='loss';
                }
            }
            add('div','Same members and Avg growth use only members with both readings. Fractions show score coverage.',td);
            tr.onkeydown=event=>{if(event.key==='Escape'){event.stopPropagation();close(true);}};
            parent.after(tr);expanded={tr,button};
            button.setAttribute('aria-expanded','true');button.setAttribute('aria-controls',tr.id);
        }
        function draw(tr,nameCell,row){
            const {joined,left,territory,metrics}=row.summary;
            const button=add('button',undefined,nameCell);button.type='button';button.className='';
            button.dataset.action='tribe-breakdown';button.setAttribute('aria-expanded','false');
            button.setAttribute('aria-label','Member and score details for '+row.name);
            button.title='Member and score details';button.onclick=()=>breakdown(button,row);
            const pair=(cell,gained,lost)=>{
                const line=add('small',undefined,cell);
                if(!gained&&!lost){line.textContent='0';return;}
                if(gained)add('span','+'+number(gained),line).dataset.sign='gain';
                if(lost)add('span',(gained?'  ':'')+'−'+number(lost),line).dataset.sign='loss';
            };
            for(const [key] of headers.slice(2)){
                const cell=add('td',undefined,tr);cell.dataset.role='tribe-'+key;
                if(key==='members'){
                    cell.textContent=number(row.members);
                    if(joined)pair(cell,joined.length,left.length);
                }else if(key==='stable'||key==='average'){
                    amount(cell,row[key]);
                }else{
                    const metric=metrics[key];
                    cell.textContent=(metric.current!=null&&metric.count<row.members?'≥ ':'')+number(metric.current);
                    if(metric.count&&metric.count<row.members){
                        add('small',number(metric.count)+' / '+number(row.members),cell);
                    }else if(key==='owned'&&territory)pair(cell,territory.gained,territory.lost);
                    else if(metric.delta!=null)amount(add('small',undefined,cell),metric.delta);
                }
            }
        }
        return {headers,update,draw,close,invalidate,active:()=>!strip.hidden&&selected===1};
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
        panel.style.cssText='padding:6px 8px;margin:5px 0;min-width:0;width:100%;box-sizing:border-box;';
        styleRecordsPanel(document,panel);
        const add=(tag,text,parent=panel)=>{const el=document.createElement(tag);if(text !== undefined)el.textContent=text;if(tag==='p')el.style.margin='6px 0';if(tag==='td')el.className='lit-item';if(tag==='button')el.className='btn';parent.append(el);return el;};
        const mast=add('div');mast.dataset.role='mast';
        const header=add('div',undefined,mast);header.dataset.role='header';
        const heading=add('h2','Tribal Chronicle',header);heading.style.margin='0';heading.append(document.createTextNode(' '));
        const version=add('small',`v${VERSION}`,heading);version.dataset.role='version';version.setAttribute('aria-label',`Script version ${VERSION}`);version.style.cssText='font-weight:normal;white-space:nowrap;';
        const signature=add('small','Made by Simple Geb',header);signature.dataset.role='signature';
        const buttons=add('div',undefined,header);buttons.dataset.role='header-actions';

        const headingControls=addEditionHeading(add,buttons,launchContext);
        if(headingControls?.updateStatus){
            headingControls.updateStatus.style.fontSize='90%';
            header.insertBefore(headingControls.updateStatus,buttons);
        }
        const summary=add('div',undefined,mast);summary.dataset.role='status-line';
        const statusCopy=add('div',undefined,summary);statusCopy.dataset.role='status-copy';
        const status=add('span','',statusCopy);status.setAttribute('role','status');status.setAttribute('aria-live','polite');
        // A later map-only save resolves just the map warning. Keep the
        // original ranking result, elapsed time and missing-score notices.
        const mapWarning=document.createElement('span');
        let mapWarningAt=0;
        function showCollectionResult(result,mapProblem,details=''){
            status.textContent=result;
            if(mapProblem){
                mapWarningAt=Date.now();
                mapWarning.textContent=' '+mapProblem;
                status.append(mapWarning);
            }
            if(details)status.append(details);
        }
        const worldStatus=add('span',undefined,buttons);worldStatus.dataset.role='world-refresh';worldStatus.style.cssText=`display:${EDITION.worldRefreshInterval?'block':'none'};font-size:90%;`;worldStatus.hidden=!EDITION.worldRefreshInterval;buttons.prepend(worldStatus);
        const snapshotInfo=add('span',undefined,statusCopy);snapshotInfo.dataset.role='snapshot';snapshotInfo.hidden=true;snapshotInfo.style.display='none';
        const freshness=add('div',undefined,summary);freshness.hidden=true;freshness.dataset.role='freshness';
        const ageBadge=parent=>{const el=add('span',undefined,parent);el.dataset.age='unknown';return el;};
        const recordAge=ageBadge(freshness),statsAge=ageBadge(freshness),mapAge=ageBadge(freshness);
        const recordInfo=add('details',undefined,summary);recordInfo.dataset.role='record-info';recordInfo.hidden=true;recordInfo.style.cssText='display:none;max-width:100%;';
        const recordSummary=add('summary','Details',recordInfo);
        recordSummary.setAttribute('aria-label','Record details');recordSummary.style.cursor='pointer';
        const recordInfoText=add('p',undefined,recordInfo);recordInfoText.style.margin='4px 0';

        const collectionTimes=add('p',undefined,recordInfo);
        add('p','Quick Refresh updates statistics, tribe performance and the map. Full Refresh also rebuilds the resource rankings and their tribe assignments. Both share the map refresh cooldown. Time comparisons use the closest saved readings at or before each target, up to 24 hours earlier. The dates shown are the actual baselines.',recordInfo);
        const dates=createRecordDates(window,panel),tableFit=fitRankingTable(window,panel);
        const cacheNotice=add('p');cacheNotice.dataset.role='cache-notice';cacheNotice.hidden=true;cacheNotice.style.display='none';
        const settings=add('details',undefined,summary);settings.dataset.role='settings';add('summary','Settings',settings).style.cursor='pointer';
        const settingsFields=add('div',undefined,settings);settingsFields.style.cssText='display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:6px;';
        const todaySection=add('div');todaySection.dataset.role='personal-today';
        const actions=add('div');actions.dataset.role='actions';
        const filters=add('div',undefined,actions);filters.dataset.role='filters';
        const filterRow=add('div',undefined,filters);filterRow.dataset.role='filter-row';filterRow.style.cssText='display:grid;align-items:center;gap:8px;min-width:0;';
        const historyBar=add('div',undefined,filters);historyBar.dataset.role='history-bar';historyBar.hidden=true;
        const period=add('label','Period ',historyBar);period.dataset.role='compare-period';
        const compare=add('select',undefined,period);compare.dataset.field='comparison';compare.setAttribute('aria-label','Comparison period');
        for(const [key,label] of [['full','Last full snapshot'],['1','Last 24 hours'],['7','Last 7 days'],['30','Last 30 days']]){
            add('option',label,compare).value=key;
        }
        const comparisonMeta=add('div',undefined,historyBar);comparisonMeta.dataset.role='comparison-meta';
        const comparison=add('span',undefined,comparisonMeta);comparison.dataset.role='snapshot-comparison';
        const tools=add('div',undefined,filters);tools.dataset.role='tools';
        const searchRow=add('div',undefined,tools);searchRow.dataset.role='search-row';searchRow.style.cssText='display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;';
        const load=add('button','Load rankings',buttons);load.dataset.action='load';load.type='button';
        const quick=add('button','Quick Refresh',buttons);quick.dataset.action='quick-refresh';quick.type='button';quick.hidden=true;
        quick.title='Update points, OD, tribe performance and the map. Uses the shared hourly refresh.';
        const refresh=add('button','Full Refresh',buttons);refresh.title='Reload rankings, statistics and the map. Uses the shared hourly refresh.';refresh.dataset.action='refresh';refresh.type='button';refresh.hidden=true;refresh.style.display='none';
        const cancel=add('button','Cancel',buttons);cancel.dataset.action='cancel';cancel.type='button';cancel.disabled=true;cancel.hidden=true;cancel.style.display='none';
        const close=add('button','Close',buttons);close.dataset.action='close';close.type='button';
        if(headingControls?.update)buttons.insertBefore(headingControls.update,close);
        const viewLabel=add('label',undefined,filterRow);viewLabel.dataset.role='view-label';
        add('span','Rankings',viewLabel);
        const view=add('select',undefined,viewLabel);view.dataset.field='view';view.name='sg-record-view';view.disabled=true;
        for(const [value,title] of [['players','Players'],['tribes','Tribes'],['favorites','Favorites']]){const option=add('option',title,view);option.value=value;}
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
        distanceEnabled.setAttribute('aria-label','Within distance');distanceLabel.append(document.createTextNode('Within'));
        const radiusLabel=add('label',undefined,distanceFilter),radius=add('input',undefined,radiusLabel);
        radius.type='number';radius.name='sg-distance';radius.dataset.field='distance';radius.min='0';radius.max='1413';radius.step='any';radius.value='10';
        radius.setAttribute('aria-label','Maximum distance in fields');radius.style.width='5.5em';
        const originText=add('span',undefined,radiusLabel);
        const sizeFilter=add('div',undefined,filterRow);sizeFilter.dataset.role='minimum-points-filter';
        const minimumLabel=add('label',undefined,sizeFilter),minimumPoints=add('input',undefined,minimumLabel);
        minimumPoints.type='checkbox';minimumPoints.name='sg-minimum-points';minimumPoints.dataset.field='minimum-points';
        const sizeText=add('span',undefined,minimumLabel);
        const sizeHelp=add('p',undefined,recordInfo);sizeHelp.id='sg-minimum-points-help';
        minimumPoints.setAttribute('aria-describedby',sizeHelp.id);
        const continentRefresh=add('button','Load continents',continentFilter);continentRefresh.type='button';continentRefresh.dataset.action='refresh-continents';
        const continentStatus=add('span','Not loaded.',continentFilter);continentStatus.dataset.role='continent-status';continentStatus.setAttribute('aria-live','polite');continentStatus.style.fontSize='90%';
        const continentInfo=add('details',undefined,summary);continentInfo.dataset.role='continent-info';continentInfo.style.cssText='max-width:100%;overflow-wrap:anywhere;';add('summary','Map',continentInfo).style.cursor='pointer';add('p','Current public village export presence: a player matches when they own at least one village on the selected continent at download time. Records remain player-wide; this does not measure resources earned there or historical ownership.',continentInfo);
        const distanceHelp=add('p',undefined,continentInfo);distanceHelp.id='sg-distance-help';
        distanceEnabled.setAttribute('aria-describedby',distanceHelp.id);
        summary.append(settings);
        const distanceHint=add('span',undefined,distanceFilter);distanceHint.style.fontSize='90%';
        const continentTimestamp=add('span',undefined,continentInfo);continentTimestamp.dataset.role='continent-timestamp';continentTimestamp.style.cssText='display:block;font-size:90%;margin:4px 0;';
        const villageLabel=add('label',undefined,settingsFields),includeVillages=add('input',undefined,villageLabel);includeVillages.type='checkbox';includeVillages.name='sg-include-villages';includeVillages.dataset.field='include-villages';includeVillages.checked=true;villageLabel.append(document.createTextNode('Villages'));
        const requestDelay=EDITION.minimumDelay,requestMaximum=EDITION.maximumConcurrency;
        add('span',requestDelay+' ms between requests · '+requestMaximum+' simultaneous requests max.',settingsFields).dataset.role='request-limits';
        const output=add('div',undefined,tools);output.style.display='contents';
        view.setAttribute('aria-label','Ranking view');only.setAttribute('aria-label','Show only members of the selected tribe');includeVillages.setAttribute('aria-label','Load village counts');
        let controller=null,todayController=null,ticker=null,epoch=0,todayEpoch=0,model=null,lastComplete=null,refreshing=false,page=0,pageSize=25,viewName='players',tribeOnly=false,lastFetchStartedAt=null;
        let continentController=null,continentIndex=null,continentVersion=0,continentPhase='idle',continentError='',selectedContinent='';
        const worldGate=createWorldRefreshGate(window);
        let worldNextAllowedAt=0,worldGatePending=Boolean(EDITION.worldRefreshInterval),worldGateError='',worldTimer=null;
        let continentCache=continentServices.cache;
        try{if(continentCache===undefined)continentCache=createContinentCache(window);}catch(error){continentCache={read:async()=>{throw error;},write:async()=>{throw error;}};}
        const continentLoader=continentServices.loader||loadContinents;
        let renderedContinentIndex,renderedOrigin,distances=null;
        const coordinate=value=>/^([0-9]{1,3})$/.test(String(value))?Number(value):NaN;
        const validRadius=()=>Number.isFinite(radius.valueAsNumber)&&radius.validity.valid;
        const activeVillage=()=>{
            const village=window.game_data?.village,x=coordinate(village?.x),y=coordinate(village?.y);
            const origin=Number.isInteger(x)&&Number.isInteger(y)?x+'|'+y:'';
            return {x,y,origin};
        };
        const updateMapStatus=()=>{
            continentStatus.textContent=continentPhase==='loading'?'Loading continents…':continentIndex?continentError:continentError||'Not loaded.';continentStatus.hidden=!continentStatus.textContent;continentStatus.style.display=continentStatus.hidden?'none':'';
        };
        // Status-only updates must not mark a changed origin as rendered
        // before the distance order has been rebuilt for that village.
        const syncMapStatus=()=>{
            if(!syncVillage())updateMapStatus();
        };
        const updateContinents=()=>{
            const {x,y,origin}=activeVillage();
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
            updateMapStatus();
            continentFilter.hidden=viewName==='tribes';continentFilter.style.display=continentFilter.hidden?'none':'inline-flex';
        };
        const queries={players:'',tribes:'',favorites:''},drafts={players:'',tribes:'',favorites:''};
        const currentURL=window.location.href;
        let viewer=window.game_data?.player;
        // A village switch can replace game_data or the URL without remounting.
        // Never reuse a snapshot's navigation context for profile links.
        const villageId=()=>String(window.game_data?.village?.id??'');
        // During same-document navigation the URL can still name the last
        // village. Use the same game context as distance, including at mount.
        const profileURL=(location,id)=>{
            if(!/^[1-9]\d*$/.test(id))return location;
            const base=new URL(location);
            base.searchParams.set('village',id);
            return base.href;
        };
        let profileLocation=currentURL,profileVillage=villageId();
        let profileBase=profileURL(profileLocation,profileVillage);
        function syncProfiles(){
            if(todayContextExpired)return;
            const location=window.location.href,id=villageId();
            if(profileLocation===location&&profileVillage===id)return;
            profileVillage=id;profileLocation=location;
            const next=profileURL(location,id);
            if(next===profileBase)return;
            profileBase=next;
            rowCache?.rows.clear();
            for(const link of panel.querySelectorAll('tbody a[href]')){
                const params=new URL(link.href).searchParams;
                link.href=gameURL(profileBase,{screen:params.get('screen'),id:params.get('id')});
            }
        }
        const settingsURL=new URL(currentURL),settingsWorld=/^[a-z0-9_-]{1,40}$/i.test(window.game_data?.world||'')?window.game_data.world:settingsURL.hostname;
        const settingsKey=`${EDITION.settingsNamespace}:${settingsURL.origin}:${settingsWorld}`;
        let savedSettings=null;
        try{
            const value=JSON.parse(window.localStorage.getItem(settingsKey));
            if(value?.version===1&&[25,50,100,250].includes(value.pageSize)&&['players','tribes','favorites'].includes(value.view)&&typeof value.tribeOnly==='boolean'&&typeof value.selectedTribe==='string'&&/^(?:[1-9]\d{0,19})?$/.test(value.selectedTribe)&&typeof value.includeVillages==='boolean')savedSettings=value;
        }catch{/* Preferences must never prevent loading or restoring rankings. */}
        if(savedSettings){pageSize=savedSettings.pageSize;viewName=savedSettings.view;tribeOnly=savedSettings.tribeOnly;includeVillages.checked=savedSettings.includeVillages;}
        if(['full','1','7','30'].includes(savedSettings?.comparison))compare.value=savedSettings.comparison;
        const nativeTodayContext=Boolean(document.querySelector('#in_a_day_ranking_table'));
        const todayHeading=add('div',undefined,todaySection);todayHeading.dataset.role='today-heading';
        const todayToggle=add('button','Today',todayHeading);
        add('span','’s resources',todayToggle).dataset.role='today-label-tail';
        todayToggle.setAttribute('aria-label','Today’s resources');
        todayToggle.type='button';todayToggle.className='';todayToggle.dataset.action='toggle-today';
        const todaySummary=add('small',undefined,todayHeading);todaySummary.dataset.role='today-total-summary';
        const todayRefresh=add('button','Refresh today',todayHeading);todayRefresh.type='button';todayRefresh.dataset.action='refresh-today';
        const todayStatus=add('span','Not loaded.',todayHeading);todayStatus.dataset.role='today-status';todayStatus.setAttribute('aria-live','polite');
        const todayAge=ageBadge(todayStatus);todayAge.hidden=true;
        const comparisonInfo=add('details',undefined,todayHeading);comparisonInfo.dataset.role='today-comparison-info';comparisonInfo.hidden=true;comparisonInfo.style.cssText='display:none;max-width:100%;';
        const todayDetails=add('summary','Details',comparisonInfo);
        todayDetails.setAttribute('aria-label','Today details');todayDetails.style.cursor='pointer';
        const readingText=add('p',undefined,comparisonInfo);readingText.style.margin='4px 0';
        const comparisonText=add('p',undefined,comparisonInfo);comparisonText.style.margin='4px 0';
        todayHeading.append(todayRefresh);
        const todayBody=add('div',undefined,todaySection);todayBody.dataset.role='today-body';todayBody.id='sg-today-body';
        todayToggle.setAttribute('aria-controls',todayBody.id);
        const todayCollapseKey=settingsKey+':today-collapsed';
        try{todayBody.hidden=window.localStorage.getItem(todayCollapseKey)==='1';}catch{/* Open by default. */}
        const todayScroll=add('div',undefined,todayBody);
        todayScroll.dataset.role='today-table';todayScroll.style.cssText='overflow-x:auto;max-width:100%;';
        const todayCache=createTodayCache(window,settingsWorld);
        const daily=createDailyPerformance(window,add,todayScroll,settingsWorld,todayCache);
        const pendingPageScores=new Map();
        // Remember a newer day across panel relaunches on the same stale page.
        const observedDay=Symbol.for('sg-combined-records:observed-server-day:v1');
        // A validated category can establish midnight even if the three
        // readings span two days and cannot form a complete personal row.
        const onServerDay=(date,day=serverDay(document))=>{
            if(day&&date>day&&date>(document[observedDay]||''))document[observedDay]=date;
        };
        let priorToday=null,savedAtStart=null,todayContextExpired=false,todayUnsaved=false;
        let todayReadAt=null,todayEnabled=nativeTodayContext,todayData=null,todayPhase='idle',todayReason='',todayCells=null;
        const updateTodayAge=now=>{
            const source=todayData.cached?'Cached':todayUnsaved?'Server':'Saved';
            updateAge(todayAge,source,todayReadAt,now,true);
        };
        const syncTodayHeading=()=>{
            const ready=!todayContextExpired&&todayPhase==='ready';
            todayToggle.setAttribute('aria-expanded',String(!todayBody.hidden));
            todayToggle.disabled=todayContextExpired;
            todaySummary.hidden=!todayBody.hidden||!ready||!validSnapshotScore(todayData.total);
            todaySummary.textContent=todaySummary.hidden?'':'Total '+todayData.total.toLocaleString();
            comparisonInfo.hidden=todayBody.hidden||!ready;
            comparisonInfo.style.display=comparisonInfo.hidden?'none':'';
        };
        todayToggle.onclick=()=>{
            // Check the server day and account before revealing a previously hidden row.
            updateClock();
            if(todayContextExpired)return;
            todayBody.hidden=!todayBody.hidden;
            syncTodayHeading();
            try{window.localStorage.setItem(todayCollapseKey,todayBody.hidden?'1':'0');}catch{/* Keep the in-panel choice. */}
        };
        const updateToday=()=>{
            if(todayEnabled&&!todayCells){
                const table=add('table',undefined,todayScroll);table.className='vis';table.style.width='100%';
                const head=add('tr',undefined,add('thead',undefined,table));for(const title of ['Player','Total','Plundered','Villages plundered','Scavenged'])add('th',title,head);
                const tr=add('tr',undefined,add('tbody',undefined,table));tr.className='lit';
                const player=add('td',undefined,tr),name=viewer?.name||'You';
                if(todayContextExpired)player.textContent='—';
                else if(viewer?.id!=null&&/^[1-9]\d*$/.test(String(viewer.id))){const link=add('a',name,player);link.href=gameURL(profileBase,{screen:'info_player',id:String(viewer.id)});}else player.textContent=name;
                todayCells=['total','loot','villages','scavenge'].map(key=>({key,element:add('td','—',tr)}));
            }
            const ownRecord=model?.complete&&viewer?.id!=null?model.datasets.players.find(row=>row.id===String(viewer.id)):null;
            const labels={total:'combined resource total (sum of your personal resource records)',loot:'plundered resource record',villages:'villages plundered record',scavenge:'scavenged resource record'};
            const captions={total:'Total',loot:'Plundered',villages:'Villages plundered',scavenge:'Scavenged'},comparisons=[];
            for(const cell of todayCells||[]){
                if(todayPhase!=='ready'||!validSnapshotScore(todayData[cell.key])){cell.element.textContent=todayPhase==='loading'?'…':'—';continue;}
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
            syncTodayHeading();
            comparisonText.textContent=todayPhase==='ready'?`% of your own best records${model?.complete?' (snapshot '+model.loadedTimeText+')':''}. Total = best scavenged + best plundered; percentages may exceed 100%. ${[...new Set(comparisons)].join(' ')}`:'';
            daily.update(todayPhase==='ready'?todayData:null,ownRecord,todayContextExpired);
            if(todayPhase==='ready'){
                const origin=todayData.pageOnly?'On page':todayData.cached?'Cached':'Server';
                readingText.textContent=origin+(todayData.mixed?' + page':'')+' · '+todayData.date+' '+todayData.time+
                    ' server time.'+(todayData.mixed?' Page updates are not saved.':'');
                if(todayData.pageOnly)todayStatus.textContent='On page '+todayData.time;
                else{
                    todayStatus.replaceChildren(todayAge);
                    if(todayData.mixed)todayStatus.append(' + page');
                    if(todayUnsaved)todayStatus.append(' · Not saved');
                }
                if(todayReason)todayStatus.append(' · '+todayReason);
            }else{
                readingText.textContent='';
                todayStatus.textContent=todayPhase==='loading'?'Updating…':todayPhase==='idle'?'Not loaded.':
                    'Unavailable'+(todayReason?': '+todayReason.replace(/^Today values unavailable:\s*/i,''):'');
            }
            refreshPanelTooltips();
        };
        const checkTodayContext=()=>{
            if(!todayContextExpired&&todayCache.sameContext())return true;
            todayRefresh.disabled=true;
            if(!todayContextExpired){
                todayContextExpired=true;
                invalidateNativeToday(document);
                todayController?.abort();
                pendingPageScores.clear();priorToday=null;savedAtStart=null;todayData=null;todayReadAt=null;
                todayPhase='unavailable';todayReason='Player context changed. Reload the page.';
                todayAge.hidden=true;todayAge.textContent='';todayAge.removeAttribute('aria-label');
                if(todayCells)todayCells[0].element.parentElement.cells[0].textContent='—';
                updateToday();
                clearViewer();
            }
            return false;
        };
        // replaceState does not dispatch popstate. Validate on activation too,
        // including opening a profile in another tab or via its context menu.
        const checkProfile=event=>{
            if(!event.target.closest?.('tbody a[href]'))return;
            if(!checkTodayContext()){event.preventDefault();return;}
            syncProfiles();
        };
        for(const event of ['click','auxclick','contextmenu'])panel.addEventListener(event,checkProfile,true);
        const mergePageScore=(data,part,initial=false)=>{
            const key=RECORD_FIELDS[part.type];
            if(!key)return data;
            // Only changes observed after opening can overlay a complete row
            // restored from another tab. Initial or replayed markup may be stale.
            const liveCategories=initial?undefined:{...(data?.date===part.date?data.liveCategories:{}),[key]:part};
            // A standalone label belongs to its current category. Switching
            // categories must not assemble a complete row out of page fragments.
            if(!data||data.date<part.date||data.pageOnly&&data.date===part.date&&!Object.hasOwn(data,key)){
                return {[key]:part.value,date:part.date,time:part.time,pageOnly:true,liveCategories};
            }
            // A complete read wins a tie with a native label. Consecutive
            // native changes for one category have an observable order.
            const previousTime=personalTime(data,key);
            if(data.date!==part.date||part.time<previousTime||
                part.time===previousTime&&!data.pageOnly&&!data.liveCategories?.[key])return data;
            const next={...data,[key]:part.value,liveCategories};
            if(validSnapshotScore(next.loot)&&validSnapshotScore(next.scavenge)){
                if(!validSnapshotScore(next.loot+next.scavenge))return data;
                next.total=next.loot+next.scavenge;
            }
            next.mixed=!next.pageOnly;
            if(data.serverTimes){
                next.serverTimes={...data.serverTimes,[key]:part.time};
                next.time=personalTimeRange(next.serverTimes);
            }else next.time=next.pageOnly?part.time:data.time.slice(0,8)+'–'+part.time;
            return next;
        };
        const setToday=(phase,data=null,reason='')=>{
            if(!checkTodayContext())return;
            const now=Date.now(),day=serverDay(document);
            if(phase==='ready'&&!data.cached&&!data.pageOnly)onServerDay(data.date,day);
            const staleDay=day&&day<document[observedDay];
            // Only an interrupted read can restore the in-memory display. Never
            // revive it after a rejected server day or a superseding tab write.
            const fallback=phase==='unavailable'&&day&&priorToday?.data.date===day?priorToday:null;
            let retainedAt=null,unsaved=false;
            if(phase==='loading'){
                priorToday=todayPhase==='ready'?{data:todayData,readAt:todayReadAt,unsaved:todayUnsaved}:null;
                savedAtStart=todayCache.read();
                pendingPageScores.clear();
            }else if(staleDay){
                // Neither the saved row nor native changes on this page can
                // represent today until its server calendar catches up.
                pendingPageScores.clear();
                phase='unavailable';data=null;reason='Server day changed. Reload the page or refresh today once the date updates.';
            }else if(phase==='ready'&&day&&day!==data.date){
                phase='unavailable';data=null;reason='Server day changed. Use Refresh today.';
            }else if(phase==='ready'&&!data.cached&&!data.pageOnly){
                const result=todayCache.save(data,now,savedAtStart);
                if(result==='saved')daily.save(data);
                if(result==='superseded'){
                    phase='unavailable';data=null;reason='A newer reading is already saved.';
                }else if(result!=='saved')unsaved=true;
            }
            if(phase==='unavailable'&&!staleDay){
                const saved=todayCache.read();
                if(fallback&&(!saved||!fallback.data.cached&&fallback.readAt>saved.readAt)){
                    phase='ready';data=fallback.data;retainedAt=fallback.readAt;unsaved=fallback.unsaved;
                }else if(saved){
                    phase='ready';data={...saved,cached:true};
                    // A native change leaves the complete row's readAt unchanged.
                    // Recheck each observation against the restored category time
                    // before applying any changes that arrived during the read.
                    // Legacy rows have a single range end that advances on each change.
                    const priorParts=Object.values(fallback?.data.liveCategories??{});
                    priorParts.sort((a,b)=>a.time.localeCompare(b.time));
                    for(const part of priorParts)data=mergePageScore(data,part);
                }
            }
            if(phase!=='loading'){priorToday=null;savedAtStart=null;}
            // Apply newer changes per category only after saving the complete
            // reading. Without one, the last standalone label remains visible.
            for(const part of pendingPageScores.values()){
                if(part.date!==day)continue;
                data=mergePageScore(data,part);
                if(data)phase='ready';
            }
            pendingPageScores.clear();
            if(phase==='ready')todayEnabled=true;
            todayPhase=phase;todayData=data;todayReason=reason;todayUnsaved=unsaved;
            todayReadAt=phase==='ready'&&!data.pageOnly?(retainedAt??(data.cached?data.readAt:now)):null;
            todayAge.hidden=!todayReadAt;
            if(todayReadAt)updateTodayAge(now);
            updateToday();
        };
        const acceptPageScore=(part,initial)=>{
            if(!nativeTodayContext||part.date<document[observedDay])return;
            if(todayPhase==='loading'){
                // Repeated categories move to the end in observation order.
                pendingPageScores.delete(part.type);
                pendingPageScores.set(part.type,part);
                return;
            }
            const next=mergePageScore(todayData,part,initial);
            if(next===todayData)return;
            if(next.pageOnly)setToday('ready',next);
            else{todayData=next;updateToday();}
        };
        const serverStatus=add('div',undefined,statusCopy);serverStatus.dataset.role='server-pause';serverStatus.hidden=true;
        const serverPause=createServerPause(window,scheduleWorldAvailability);
        const acquireCollection=createCollectionLock(window,()=>{
            // A suspended tab may have missed both notifications and the
            // stale-write check. Reconcile from local storage when idle.
            pendingSync.add('scores');
            pendingSync.add('map');
            readWorldAvailability();
        });
        let collection=null,collectionStart=null;
        const enterCollection=async signal=>{
            collection=await acquireCollection(signal);
            collectionStart=lastFetchStartedAt;
            aborted(signal);
            collection.check?.();
        };
        const leaveCollection=async()=>{
            if(!collection)return;
            // Keep the final start interval even when the next job is in another tab.
            const owner=collection;
            collection=null;
            if(lastFetchStartedAt!==collectionStart){
                const remaining=requestDelay-(window.performance.now()-lastFetchStartedAt);
                if(remaining>0)await pause(Math.ceil(remaining));
            }
            await owner.release();
        };
        const sharedFetch=async (url,options,markStart)=>{
            if(!panel.isConnected){dispose();throw new Error('Panel closed.');}
            if(serverPause.blocked())throw Object.assign(new Error('The server requested a pause.'),{code:'RATE_LIMITED'});
            checkActiveGameAccess(document);
            collection?.check?.();
            // The storage check can block. Measure pacing from the actual
            // network start in both the panel and the caller's request pool.
            lastFetchStartedAt=window.performance.now();
            markStart?.();
            const response=await window.fetch(url,{cache:'no-store',...options});
            serverPause.observe(response);
            return response;
        };
        const fetchToday=(url,options,markStart)=>{
            if(!checkTodayContext())throw new Error('Player context changed. Reload the page.');
            return sharedFetch(url,options,markStart);
        };
        const needsPanelPace=()=>lastFetchStartedAt!==null&&window.performance.now()-lastFetchStartedAt<requestDelay;
        const waitForPanelPace=async signal=>{
            while(needsPanelPace()){
                const remaining=requestDelay-(window.performance.now()-lastFetchStartedAt);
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
        const tribeId=player=>/^[1-9]\d*$/.test(String(player?.ally))?String(player.ally):null;
        let ownTribe=tribeId(viewer);
        function syncTribe(){
            if(todayContextExpired)return false;
            const current=window.game_data?.player,next=tribeId(current);
            if(ownTribe===next)return false;
            if(!tribeOnly&&selectedTribe===(ownTribe||''))selectedTribe=next||'';
            viewer=current;ownTribe=next;rowCache=null;tribeOptionsState=null;
            return true;
        }
        function clearViewer(){
            // Never reuse a previous account's highlighted rows, self jump or
            // ownership labels after the personal data context has expired.
            viewer=null;ownTribe=null;
            rowCache=null;tribeOptionsState=null;renderedContinentIndex=undefined;
            if(panel.isConnected)render();
        }
        let selectedTribe=savedSettings?savedSettings.selectedTribe:ownTribe||'';
        const saveSettings=()=>{
            try{window.localStorage.setItem(settingsKey,JSON.stringify({version:1,pageSize,view:viewName,comparison:compare.value,tribeOnly,selectedTribe,includeVillages:includeVillages.checked}));}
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
        let cleaning=false,restoring=false,restoreVersion=0;
        let pendingSave=null,saveController=null;
        const working=()=>Boolean(controller||todayController||continentController||cleaning||saveController);
        const editionControls=createEditionControls({window,document,panel,headingControls,isBusy:working,onActions:()=>updateActions(),launchContext});
        const isBusy=()=>working()||editionControls.busy;
        const diagnostics=createDiagnostics(add,recordInfo,settings,source=>cache.describe(currentURL,{
            includeVillages:source.includeVillages,fullLoadedAt:source.loadedAt,statsLoadedAt:source.statsLoadedAt,currentRows:source.rows
        }));
        const refreshReport=createRefreshReport(window,add,statusCopy,settings);
        const saveHelp=add('div',undefined,statusCopy);
        const retrySave=add('button','Retry save',saveHelp);
        retrySave.type='button';
        retrySave.dataset.action='retry-save';
        saveHelp.append(' Save locally before closing. No new requests.');
        // A separate local result can be reopened without changing the roster
        // used by Quick, comparisons or local history.
        const unsavedPartials=new Map();
        // A manual switch lasts for this result. A new partial opens by
        // default, even if a Quick subsequently updates the older Full.
        let partialResult=null,preferComplete=false;
        const partialBar=add('div',undefined,statusCopy);
        partialBar.dataset.role='partial-ranking';
        const partialLabel=add('div',undefined,partialBar);
        partialLabel.style.display='inline';
        const showPartial=add('button','View partial results',partialBar);
        showPartial.type='button';showPartial.dataset.action='show-partial';
        function setPartial(result){
            partialResult=result;preferComplete=false;
            partialLabel.replaceChildren();
            if(!result)return;
            const {gaps,completedSources,includeVillages,loadedAt,totalPages,saved}=result;
            partialLabel.append('Partial · '+(saved?'Saved ':'This panel only · ')+new Date(loadedAt).toLocaleString()+
                (includeVillages?' · Villages on':' · Villages off')+(totalPages===null?' · Stopped early':'')+' · ');
            const expanded=gaps.length>1||gaps.some(gap=>gap.detail);
            const issues=expanded?add('details',undefined,partialLabel):partialLabel;
            if(expanded){
                issues.style.display='inline-block';
                add('summary',gaps.length+' ranking issue'+(gaps.length===1?'':'s'),issues);
            }
            for(const type of TYPES){
                if(type==='loot_vil'&&!includeVillages)continue;
                const pages=gaps.filter(gap=>gap.type===type);
                if(!pages.length&&completedSources?.[type]!==false)continue;
                const missing=pages.filter(gap=>gap.missing===1).length;
                const label=add(expanded?'div':'span',CATEGORY_NAMES[type],issues);
                if(!pages.length)label.append(' · incomplete');
                if(missing>1)label.append(' · '+(totalPages===null||missing<pages.length?'at least ':'')+missing+' missing records');
                for(const gap of pages){
                    if(gap.reason==='coverage'){
                        label.append(' · previously listed record missing');
                        continue;
                    }
                    const reason=gap.missing===1?(gap.rank?'missing rank '+gap.rank:'missing record'):
                        gap.reason==='movement'?'ranking positions changed':
                        gap.reason==='budget'?'verification limit reached'+(gap.skipped?', page omitted':', ranking stopped'):'incomplete page';
                    label.append(' · offset '+gap.offset+' · '+reason+(gap.detail?' ('+gap.detail+')':''));
                }
            }
            partialLabel.append(' ');
        }
        const modeMatches=()=>lastComplete?.includeVillages===includeVillages.checked;
        const quickReady=()=>!restoring&&modeMatches()&&lastComplete.saved&&lastComplete.rows.length>0;
        // Finish restoring the fallback before offering an hourly collection.
        const waitingForSnapshot=()=>Boolean(EDITION.worldRefreshInterval&&restoring);
        const worldBlocked=()=>serverPause.blocked()||waitingForSnapshot()||worldGatePending||worldGateError!==''||Date.now()<worldNextAllowedAt;
        const approved=action=>!EDITION.worldRefreshInterval||confirmCollection(window,action,includeVillages.checked);
        function updateClock(){
            const now=Date.now(),pause=serverPause.remaining(now);
            serverStatus.hidden=!pause;
            serverStatus.textContent=pause?'Server pause · retry in '+formatRemaining(pause):'';
            if(EDITION.worldRefreshInterval){
                const remaining=Math.max(worldNextAllowedAt-now,pause);
                const text=worldGatePending?'Checking world refresh…':worldGateError||
                    (remaining>0?'Refresh in '+formatRemaining(remaining):waitingForSnapshot()?'Reading saved rankings…':'Refresh ready');
                if(worldStatus.textContent!==text)worldStatus.textContent=text;
                worldStatus.dataset.state=worldGateError?'error':remaining>0?'waiting':'ready';
            }
            if(model?.complete){
                // A Full refresh can finish its map request a few seconds after the rankings.
                // Keep separate ages for Quick refreshes, missing sources and older maps.
                const mapTime=continentIndex?.loadedAt;
                const together=model.loadedAt===model.statsLoadedAt&&Number.isSafeInteger(mapTime)&&
                    model.loadedAt>0&&mapTime>=model.loadedAt&&mapTime<=now&&mapTime-model.loadedAt<60000;
                statsAge.hidden=mapAge.hidden=together;
                updateAge(recordAge,together?'Updated':'Records',model.loadedAt,now,together);
                if(!together){
                    updateAge(statsAge,'Statistics',model.statsLoadedAt,now);
                    updateAge(mapAge,'Map',mapTime,now);
                }
            }
            if(!checkTodayContext())return;
            if(todayReadAt)updateTodayAge(now);
            const day=serverDay(document);
            if(todayPhase==='ready'&&day&&day>todayData.date){
                setToday('unavailable',null,'New server day. Use Refresh today.');
            }else if(daily.dayChanged(day))updateToday();
        }
        const updateActions=()=>{
            const busy=isBusy(),blocked=worldBlocked();
            load.hidden=Boolean(lastComplete);refresh.hidden=!lastComplete;quick.hidden=!lastComplete;
            load.style.display=load.hidden?'none':'';refresh.style.display=refresh.hidden?'none':'';
            load.disabled=refresh.disabled=busy||blocked;
            quick.disabled=busy||blocked||!quickReady();
            const retryable=pendingSave&&(!pendingSave.source||pendingSave.source.includeVillages===lastComplete?.includeVillages);
            saveHelp.hidden=retrySave.hidden=!retryable;
            retrySave.disabled=busy||restoring||!retryable;
            partialBar.hidden=!partialResult;
            const toggle=Boolean(partialResult&&lastComplete);
            showPartial.hidden=!toggle;showPartial.style.display=toggle?'':'none';
            showPartial.disabled=!toggle||busy||restoring;
            showPartial.textContent=!toggle?'':model?.partial?'View complete ranking':'View partial results';
            diagnostics.setLocked(busy||restoring||!modeMatches()||!model?.complete);
            todayRefresh.disabled=busy||serverPause.remaining()>0;
            continentRefresh.disabled=busy||blocked||Boolean(EDITION.worldRefreshInterval&&!lastComplete);
            continentRefresh.title=lastComplete?'Collecting map data uses the same hourly world refresh allowance.':'Load rankings first; their collection includes map data.';
            const cancellable=busy&&!cleaning&&!saveController;
            editionControls.setDisabled(busy);cancel.disabled=!cancellable;cancel.hidden=!cancellable;cancel.style.display=cancellable?'':'none';
            includeVillages.disabled=busy;
            updateClock();
            if(!busy)window.queueMicrotask(syncTabs);
        };
        worldStatus.title='Quick Refresh, Full Refresh and map refresh share one collection per hour, including failed and cancelled starts.';
        function scheduleWorldAvailability(deadline=0){
            if(worldTimer!==null)window.clearTimeout(worldTimer);
            if(!panel.isConnected)return;
            // A filter change can replace the expiry tick before it runs. Recheck
            // controls on every explicit reschedule, and only at expiry on ticks.
            const now=Date.now();
            if(now>=deadline)updateActions();
            else updateClock();
            const world=worldNextAllowedAt-now,pause=serverPause.remaining(now);
            if(!EDITION.worldRefreshInterval&&!pause)return;
            const remaining=world>0&&pause?Math.min(world,pause):Math.max(world,pause);
            const nextDeadline=remaining>0?now+remaining:Infinity;
            worldTimer=window.setTimeout(()=>{
                if(!panel.isConnected)return;
                syncVillage();
                scheduleWorldAvailability(nextDeadline);
            },remaining>0?Math.min(remaining,1000):(distanceEnabled.checked||minimumPoints.checked)&&viewName!=='tribes'?1000:30000);
        }
        let gateRead=0;
        async function readWorldAvailability(){
            if(!EDITION.worldRefreshInterval)return;
            const version=++gateRead;
            try{
                const state=await worldGate.read(cache.lastFullCollection&&asyncLegacyTime);
                async function asyncLegacyTime(){
                    // Closing the panel can skip rendering. Use the actual storage read
                    // for migration and retry a failed map lookup on the next focus.
                    initialMap??=restoreMap();
                    const lookup=initialMap;
                    try{
                        const [latest,mapAt]=await Promise.all([cache.lastFullCollection(currentURL),lookup]);
                        if(mapAt===undefined)return;
                        return Math.max(latest,mapAt);
                    }finally{if(initialMap===lookup)initialMap=null;}
                }
                if(!panel.isConnected||version!==gateRead)return;
                worldNextAllowedAt=Math.max(worldNextAllowedAt,state.nextAllowedAt);worldGateError='';
            }catch(error){
                if(!panel.isConnected||version!==gateRead)return;
                worldGateError=error.message;
            }
            worldGatePending=false;scheduleWorldAvailability();
        }
        const collectionStarts=new WeakMap();
        // All world actions finish the pacing wait and these checks before
        // claiming the hour. A committed start always survives cancellation.
        const worldPage=signal=>{
            aborted(signal);
            if(!panel.isConnected)throw new Error('Panel closed.');
            checkActiveGameAccess(document);
            if(window.navigator?.onLine===false){
                const notice=collectionStarts.has(signal)?'The original hourly cooldown still applies.':'No hourly refresh used.';
                throw Object.assign(new Error('Offline. Reconnect and try again. '+notice),{code:'OFFLINE'});
            }
            const current=new URL(window.location.href);
            if(current.pathname!=='/game.php'||current.searchParams.get('screen')!=='ranking'||current.searchParams.get('mode')!=='in_a_day')throw new Error('Open Rankings → In a day before running this script.');
            return current.href;
        };
        const claimWorldRefresh=async (signal,action)=>{
            aborted(signal);
            if(acquireCollection)await enterCollection(signal);
            worldPage(signal);
            if(serverPause.blocked()||worldGatePending||worldGateError||Date.now()<worldNextAllowedAt)throw new Error(worldGateError||'World refresh is not available yet.');
            const requestedAt=Date.now();
            try{
                const state=await worldGate.claim({signal,serverPause,preflight:()=>worldPage(signal)});
                worldNextAllowedAt=state.nextAllowedAt;worldGateError='';
                const startedAt=state.nextAllowedAt-EDITION.worldRefreshInterval;
                if(EDITION.worldRefreshInterval)collectionStarts.set(signal,startedAt);
                pendingSave=null;
                refreshReport.start(action,startedAt);
                if(signal.aborted)refreshReport.cancel();
                tabs.send('gate');
            }catch(error){
                if(error.code==='WORLD_REFRESH_COOLDOWN')worldNextAllowedAt=error.nextAllowedAt;
                else if(error.code==='WORLD_REFRESH_STORAGE'){
                    worldGateError=error.message;
                    refreshReport.blocked(action,requestedAt,error);
                }
                throw error;
            }
            finally{scheduleWorldAvailability();}
            aborted(signal);
        };
        const updateSnapshotInfo=()=>{
            recordInfo.hidden=!model;recordInfo.style.display=model?'inline-block':'none';recordInfoText.textContent=model?(model.complete?`${model.saved?'Saved in this browser.':'Not saved in this browser.'} Only players with listed resource records count. Combined total adds personal bests for scavenging and plundering. Record dates may differ. Relative dates refer to the snapshot. Hover over, focus or tap a record for its date. Plundered and scavenged records also show the percentage of the leader in the full ranking. Public points and OD scores may lag. A dash means unavailable.`:'Incomplete preview: missing records are pending, world ranks are not final, and no complete snapshot has been saved.'):'';
            snapshotInfo.hidden=!model;snapshotInfo.style.display=model?'':'none';
            if(!model)return;
            const whenRead=stamp=>stamp?new Date(stamp).toLocaleString():'unavailable';
            collectionTimes.textContent='Collected in this browser · Records '+whenRead(model.loadedAt)+' · Statistics '+whenRead(model.statsLoadedAt)+' · Map '+whenRead(continentIndex?.loadedAt)+'.';
            updateClock();
            odNote.hidden=!model.odHint;
            odNote.textContent=model.odHint||'';
            const mode=model.includeVillages?'Villages on':'Villages off';
            const nextMode=model.includeVillages!==includeVillages.checked?` Next refresh: village counts ${includeVillages.checked?'included':'not loaded'}. Use Full Refresh for this setting.`:'';
            if(model.partial){
                const count=model.rows.length,known=model.verified;
                snapshotInfo.textContent=' · Partial results · ';
                const coverage=add('strong',known.toLocaleString()+' / '+count.toLocaleString()+
                    ' listed totals verified ('+percentage(known,count)+')',snapshotInfo);
                coverage.dataset.role='verified-coverage';
                coverage.title='Players with both resource scores known, out of all players listed in these results. Some players may be absent.';
                snapshotInfo.append(' · — unavailable · ≥ minimum'+nextMode);
                recordInfoText.textContent='Provisional ranks include only listed players with both resource scores known. Village counts do not affect totals. Some players may be absent. Switch to a complete ranking for world ranks, history and comparisons.';
                return;
            }
            if(!model.complete){snapshotInfo.textContent=' '+mode+nextMode+' '+(model.stopped?'Incomplete preview — loading stopped. No complete snapshot was saved. World ranks and leader percentages are unavailable.':'Incomplete preview — loading continues in this page. Missing values are pending; world ranks and leader percentages appear only after completion.');return;}
            const when=model.loadedTimeText;
            snapshotInfo.textContent=refreshing?' · Refreshing':'';
            // Keep the exact collection dates in Details at all widths.
            add('span',' · Loaded '+when,snapshotInfo).dataset.role='loaded-time';
            snapshotInfo.append((!model.includeVillages||nextMode?' · '+mode:'')+(model.saved?'':' · Not saved')+nextMode);
            refreshPanelTooltips();
        };
        const matchingPrevious=meta=>meta.complete&&Array.isArray(meta.previous?.rows)&&Number.isSafeInteger(meta.previous.loadedAt)&&meta.previous.loadedAt>0&&!Number.isNaN(new Date(meta.previous.loadedAt).getTime())&&(meta.previous.includeVillages!==false)===(meta.includeVillages!==false)?meta.previous:null;
        const prepare=(rows,meta)=>{
            const datasets={players:rows,tribes:aggregateTribes(rows)},maxima={};
            for(const name of ['players','tribes'])maxima[name]=datasets[name].reduce((max,row)=>({scavenge:Math.max(max.scavenge,row.scavenge),loot:Math.max(max.loot,row.loot),total:Math.max(max.total,row.total)}),{scavenge:0,loot:0,total:0});
            const previous=matchingPrevious(meta);
            const coverage={points:0,oda:0,odd:0,ods:0,odTotal:0};
            // A partial view may display newer Quick scores for matching IDs.
            if(meta.complete||meta.partial&&meta.statsLoadedAt)for(const row of rows)for(const key of PLAYER_SNAPSHOT_SCORES)if(validSnapshotScore(row[key]))coverage[key]++;
            const viewerPoints=coverage.points&&viewer?.id?rows.find(row=>row.id===String(viewer.id))?.points:null;
            const prepared={includeVillages:true,...meta,previous,rows,datasets,maxima,coverage,viewerPoints,fullRows:meta.fullRows||rows,
                statsLoadedAt:Object.values(coverage).some(Boolean)?meta.statsLoadedAt??meta.loadedAt:null,
                loadedTimeText:meta.complete?new Date(meta.loadedAt).toLocaleString():'',
                unaffiliated:rows.length-datasets.tribes.reduce((sum,row)=>sum+row.members,0)};
            return prepared;
        };
        const percentageFormat=new Intl.NumberFormat(undefined,{maximumFractionDigits:2});
        const percentage=(value,maximum)=>maximum===0?'—':value===maximum?'100%':
            percentageFormat.format(Math.min(99.99,value/maximum*100))+'%';
        const searchForm=add('form',undefined,searchRow);searchForm.dataset.role='search-form';searchForm.autocomplete='off';searchForm.style.cssText='display:flex;align-items:center;gap:4px;flex-wrap:wrap;max-width:100%;';
        const searchLabel=add('label',undefined,searchForm),search=add('input',undefined,searchLabel);search.type='text';search.name='sg-record-search';search.autocomplete='off';search.dataset.field='search';search.style.cssText='width:12em;max-width:100%;box-sizing:border-box;';
        const searchCount=add('span',undefined,searchLabel);searchCount.dataset.role='search-results';searchCount.hidden=true;
        const columns=createRankingColumns(window,panel,add,(action,key)=>{
            if(action==='sort'&&viewName!=='tribes')playerTools.resetGain();
            const left=output.querySelector('[data-role="ranking-scroll"]')?.scrollLeft||0;
            page=0;render();
            const scroll=output.querySelector('[data-role="ranking-scroll"]');
            if(scroll)scroll.scrollLeft=left;
            output.querySelector(`button[data-${action}="${key}"]`)?.focus({preventScroll:true});
        });
        const searchGo=add('button','Search',searchForm);searchGo.type='submit';searchGo.dataset.action='search';
        const clearSearch=add('button','Clear',searchForm);clearSearch.type='button';clearSearch.dataset.action='clear-search';
        const self=add('button','Find me',searchRow);self.type='button';self.dataset.action='self';
        let jumpToViewer;
        self.onclick=()=>{
            if(!checkTodayContext())return;
            if(syncTribe())render();
            jumpToViewer?.();
        };
        const columnView=()=>tribeView.active()?'performance':viewName;
        search.oninput=()=>{drafts[viewName]=search.value;clearSearch.disabled=!search.value&&!queries[viewName]&&!columns.hasFilters(columnView());};
        searchForm.onsubmit=event=>{event.preventDefault();drafts[viewName]=search.value;queries[viewName]=search.value.trim();page=0;render();};
        clearSearch.onclick=()=>{columns.clear(columnView());queries[viewName]=drafts[viewName]='';page=0;render();};
        let distanceOrder=null,radiusTimer=null,renderedRadius,updateRadiusRows=null,rowCache=null;
        const cancelRadius=()=>{
            if(radiusTimer!==null)window.clearTimeout(radiusTimer);
            radiusTimer=null;
        };
        const chartSelection={events:new window.EventTarget()};
        const playerDetails=createPlayerDetails(window,add,cache,currentURL,()=>model,chartSelection);
        const playerTools=createPlayerTools(window,add,{parent:filters,comparisonMeta,cache,base:currentURL,
            world:settingsWorld,selection:chartSelection,checkContext:checkTodayContext,
            redraw:()=>{page=0;render();},
            favoritesChanged:()=>{if(viewName==='favorites')render();},
            toggleFavorites:()=>{view.value=viewName==='favorites'?'players':'favorites';view.onchange();},
            refit:()=>tableFit.rowsChanged()
        });
        const tribeView=createTribeView(window,add,{parent:filters,before:historyBar,cache,base:currentURL,
            profile:()=>profileBase,changeView:()=>{page=0;render();},redraw:()=>render()
        });
        const columnPicker=createColumnPicker(window,add,historyBar,settingsKey,{
            gain:playerTools.gain,clearGain:playerTools.resetGain,
            reorder:()=>{page=0;render();},refit:()=>tableFit.refit()
        });
        // A partial view suspends the filter without changing the player's choice.
        let renderedMinimum=0,minimumRequested=false;
        const pointsFloor=()=>{
            if(todayContextExpired||!model?.complete||!model.coverage.points)return 0;
            const live=window.game_data?.player?.points;
            const current=typeof live==='string'&&/^\d+$/.test(live)?Number(live):live;
            const points=validSnapshotScore(current)&&current>0?current:model.viewerPoints;
            return validSnapshotScore(points)&&points>0?Math.ceil(points/20):0;
        };
        const updateSizeFilter=()=>{
            sizeFilter.hidden=sizeHelp.hidden=viewName==='tribes';
            filterRow.toggleAttribute('data-player-filters',!sizeFilter.hidden);
            renderedMinimum=pointsFloor();
            minimumPoints.disabled=!renderedMinimum;
            minimumPoints.checked=minimumRequested&&!minimumPoints.disabled;
            const cutoff=renderedMinimum.toLocaleString();
            sizeText.textContent=minimumPoints.checked?'≥ '+cutoff+' pts (1/20)':'≥ 1/20 of my points';
            sizeHelp.textContent=renderedMinimum?
                'Show players with at least 1/20 of your points ('+cutoff+' pts). Unknown scores are hidden. Scores can lag and do not confirm attack eligibility.':
                'The size filter needs your points and a complete ranking with player scores.';
            minimumPoints.setAttribute('aria-label','At least 1/20 of my points'+(renderedMinimum?' ('+cutoff+' pts)':''));
            minimumLabel.title=sizeHelp.textContent;
            return !sizeFilter.hidden&&minimumPoints.checked?renderedMinimum:0;
        };
        const render=()=>{
            if(!todayContextExpired&&!checkTodayContext())return;
            syncTribe();syncProfiles();
            cancelRadius();
            renderedRadius=radius.value;updateRadiusRows=null;
            const previousSearch=search;
            const restoreSearchFocus=previousSearch===document.activeElement;
            const caret=restoreSearchFocus?[previousSearch.selectionStart,previousSearch.selectionEnd]:null;
            playerDetails.close();columns.close();dates.hide();output.replaceChildren();comparison.textContent='';updateTribeFilter();updateContinents();
            const minPoints=updateSizeFilter();
            searchRow.hidden=!model;searchRow.style.display=model?'flex':'none';
            tribeStats.hidden=!model||viewName!=='tribes';
            tribeNote.hidden=tribeStats.hidden;
            historyBar.hidden=!model||Boolean(model.partial);compare.disabled=!model?.complete;
            freshness.hidden=!model?.complete;
            if(!model?.complete)columnPicker.hide();
            playerTools.update(model,viewName,todayContextExpired);
            const performance=tribeView.update(model,viewName==='tribes'&&!todayContextExpired,compare.value);
            if(!model){jumpToViewer=null;view.disabled=true;refreshPanelTooltips();return null;}
            const isTribe=viewName==='tribes',isFavorite=viewName==='favorites',preview=!model.complete;
            const source=isTribe?'tribes':'players',max=model.maxima[source];
            view.disabled=false;view.value=viewName;
            if(performance?.loading){
                columnPicker.hide();
                jumpToViewer=null;self.disabled=true;searchRow.hidden=true;searchRow.style.display='none';
                tribeNote.hidden=true;tribeStats.hidden=true;
                comparison.textContent=model.comparisonText;
                return null;
            }
            const allEntries=performance?performance.rows:isFavorite?playerTools.filter(model.rows):model.datasets[source];
            const gain=playerTools.gain();
            const query=queries[viewName].toLowerCase();
            const byDistance=!isTribe&&distanceEnabled.checked;
            const columnState=columns.prepare(columnView(),byDistance,model.includeVillages);
            let maxDistance=validRadius()?radius.valueAsNumber:-1;
            const clipDistance=()=>distanceOrder.rows.filter(row=>row.distance<=maxDistance);
            const members=!isTribe&&tribeOnly?selectedTribe:'';
            const continent=isTribe?'':selectedContinent;
            const matches=row=>(!minPoints||validSnapshotScore(row.points)&&row.points>=minPoints)&&
                (!continent||continentIndex?.players[row.id]?.includes(continent))&&
                (!members||row.tribe?.id===members)&&(!query||row.name.toLowerCase().includes(query)||
                (!isTribe&&row.tribe?.name.toLowerCase().includes(query)));
            let entries,displayState=columnState;
            if(byDistance){
                // Rank the matches first. A Rank filter then selects those positions
                // without renumbering them, even when another column is sorted.
                const filters=preview?[]:[...columnState.filters].filter(([key])=>key!=='rank');
                const rank=columnState.filters.get('rank');
                displayState={...columnState,filters:rank?[['rank',rank]]:[]};
                // Changing the radius clips the same nearest-first order. Neither
                // the membership of a tie nor its rank depends on a larger radius.
                const order=distanceOrder;
                if(!order||order.source!==allEntries||order.distances!==distances||
                    order.minPoints!==minPoints||order.members!==members||order.query!==query||order.continent!==continent||
                    order.filters.size!==filters.length||filters.some(([key,value])=>order.filters.get(key)!==value)){
                    let rows=allEntries.filter(row=>distances.has(row.id)&&matches(row))
                        .map(row=>({...row,distance:distances.get(row.id)}));
                    rows=columns.filterRows(rows,filters);
                    rows.sort((a,b)=>a.distance-b.distance||numericIDs.compare(a.id,b.id));
                    let ranked=0,previous;
                    for(const row of rows){
                        if(model.partial&&row.rank==null)continue;
                        ranked++;
                        row.rank=previous?.distance===row.distance?previous.rank:ranked;
                        previous=row;
                    }
                    distanceOrder={source:allEntries,distances,minPoints,members,query,continent,filters:new Map(filters),rows};
                }
                entries=clipDistance();
            }else entries=minPoints||query||members||continent?allEntries.filter(matches):allEntries;
            if(!preview)entries=playerTools.order(entries,displayState,columns);
            const viewerId=isTribe?viewer?.ally:viewer?.id;
            const identified=viewerId!=null&&String(viewerId)!=='0';
            let viewerIndex;
            let pages=Math.max(1,Math.ceil(entries.length/pageSize));page=Math.min(page,pages-1);
            if(isTribe)tribeCounts[1].previousElementSibling.textContent=performance?'Members':'Players listed';
            if(performance){
                tribeCounts[0].textContent=allEntries.length.toLocaleString();
                tribeCounts[1].textContent=allEntries.reduce((n,row)=>n+row.members,0).toLocaleString();
                tribeCounts[2].textContent=performance.unaffiliated.toLocaleString();
                tribeNote.textContent='Performance uses the public player roster when available. Choose the arrow next to a tribe for membership and score details.';
                comparison.textContent=performance.previousAt?'Since '+compactComparisonDate(performance.previousAt)+
                    (model.tribeReference?.saved===false?' (not saved)':''):'';
            }else if(isTribe){
                tribeCounts[0].textContent=allEntries.length.toLocaleString();
                tribeCounts[1].textContent=(model.rows.length-model.unaffiliated).toLocaleString();
                tribeCounts[2].textContent=model.unaffiliated.toLocaleString();
                tribeNote.textContent=`Totals sum listed contributors' records. Dates may differ. Changes include membership changes. ${model.unaffiliated} unaffiliated player${model.unaffiliated===1?'':'s'} excluded.${preview?' Tribe sums and player counts are provisional.':''}`;
            }
            const filtered=Boolean(minPoints||query||byDistance||columns.hasFilters(columnView())||(!isTribe&&(selectedContinent||tribeOnly&&selectedTribe)));
            searchCount.hidden=!filtered;
            search.style.paddingRight=filtered?'6.5em':'';
            clearSearch.setAttribute('aria-label',columns.hasFilters(columnView())?'Clear search and column filters':'Clear search');
            if(!performance)comparison.textContent=preview?'Changes: — · Incomplete preview':model.comparisonText;
            const controls=add('div',undefined,output);controls.dataset.role='pagination';controls.style.cssText='display:flex;align-items:center;gap:5px;flex-wrap:wrap;';
            const tableScroll=add('div',undefined,output);tableScroll.dataset.role='ranking-scroll';tableScroll.style.cssText='overflow-x:auto;max-width:100%;';
            let empty;
            function updateCount(){
                searchCount.textContent=filtered?`${entries.length}/${allEntries.length}`:'';
                searchCount.setAttribute('aria-label',`${entries.length} of ${allEntries.length} ${isTribe?'tribes':'players'} shown`);
                const message=performance&&!allEntries.length?'No affiliated players in this reading.':
                    isFavorite&&!allEntries.length?'No favorites in this ranking. Star a player in the Players view to follow them.':
                    byDistance&&maxDistance<0?'Enter a distance from 0 to 1413 fields.':
                    !entries.length?`No matching ${isTribe?'tribes':'players'}. Clear the search or adjust the filters.`:'';
                if(message){
                    empty??=add('p',undefined,output);
                    empty.textContent=message;
                }else if(empty){empty.remove();empty=null;}
            }
            updateCount();
            const table=add('table',undefined,tableScroll);table.dataset.role='ranking-table';table.className='vis';if(byDistance)table.dataset.distance='true';table.style.width='100%';
            const head=add('thead',undefined,table),hr=add('tr',undefined,head);
            if(performance)table.dataset.tribes='performance';
            const provisional=model.partial&&!isTribe;
            const rankTitle=provisional?(byDistance?'Provisional distance rank':'Provisional rank'):'Rank';
            const headers=performance?tribeView.headers:isTribe?[['rank','Rank'],['name','Tribe']]:[['rank',rankTitle],['points','Points'],['name','Player']];
            if(!performance){
                if(byDistance)headers.push(['distance','Distance']);
                if(!isTribe)headers.push(['tribe','Tribe']);
                headers.push(['total','Combined'],['loot','Plundered'],['villages','Villages plundered'],['scavenge','Scavenged']);
                if(isTribe)headers.push(['members',preview?'Players loaded':'Players listed']);
                else headers.push(['oda','ODA'],['odd','ODD'],['ods','ODS'],['odTotal','OD total']);
            }
            if(!preview)columnPicker.bind(columnView(),headers,columnState,table);
            for(const [key,title] of headers){
                const help=!performance&&Object.hasOwn(DEFEATED_PATHS,key)?model.odHint:'';
                columns.header(hr,columnState,key,title,preview||key==='villages'&&!model.includeVillages,help,gain);
            }
            let selfRow=null;
            const link=(cell,record,screen)=>{
                cell.classList.add('nowrap','sg-name');
                if(!record?.href){cell.textContent='—';return;}
                const name=add(todayContextExpired?'span':'a',record.name,cell);
                if(!todayContextExpired)name.href=gameURL(profileBase,{screen,id:record.id});
                name.classList.add(...(record.classes||[]));
            };
            const number=(row,key)=>{
                if(!preview)return row[key].toLocaleString();
                if(isTribe)return '≥ '+row[key].toLocaleString();
                if(key!=='total'&&row.pending?.[key])return model.partial?'—':'…';
                return (key==='total'&&row.pending?.total?'≥ ':'')+row[key].toLocaleString();
            };
            const metric={total:'Total resources',loot:'Plundered resources',scavenge:'Scavenged resources',villages:'Villages plundered',
                points:'Player points',oda:'Opponents defeated attacking',odd:'Opponents defeated defending',ods:'Opponents defeated supporting',odTotal:'Total opponents defeated'};
            const change=(cell,row,kind)=>{
                const delta=(PLAYER_SNAPSHOT_SCORES.includes(kind)?model.scoreChanges:model.changes?.[source])?.get(String(row.id));if(!delta)return;
                const value=delta[kind==='rank'?'rankDelta':kind+'Delta'];
                const score=PLAYER_SNAPSHOT_SCORES.includes(kind);
                if(score&&!Number.isSafeInteger(value))return;
                const text=delta.isNew?'New':kind==='rank'?(value>0?'↑'+value.toLocaleString():value<0?'↓'+(-value).toLocaleString():'='):(value>0?'+':'')+value.toLocaleString();
                const label=delta.isNew?'New entry since the selected baseline':kind==='rank'?(value>0?`Rank improved by ${value}`:value<0?`Rank fell by ${-value}`:'Rank unchanged'):`${metric[kind]} changed by ${value>0?'+':''}${value.toLocaleString()}`;
                const indicator=add('small',' '+text,cell);indicator.dataset.role=kind+'-change';indicator.setAttribute('aria-label',label);indicator.style.cssText='display:block;font-weight:normal;white-space:nowrap;';
                if(value===0)indicator.dataset.unchanged='true';
                if(kind===gain&&!delta.isNew)indicator.dataset.gain='true';
                if((kind==='rank'||score||kind===gain)&&!delta.isNew&&value!==0)indicator.style.color=value>0?'#006400':'#b00020';
            };
            const recordCell=(row,key,label,tr)=>{
                const cell=add('td',number(row,key),tr);
                cell.classList.add('nowrap','sg-resource');
                if(!preview){
                    const comparison=max[key]===0?'Leader percentage unavailable':
                        percentage(row[key],max[key])+(isTribe?' of tribe leader':' of player leader');
                    dates.attach(cell,label,isTribe?'Mixed dates':row[key+'Date'],comparison);
                }else if(!isTribe&&!row.pending?.[key])dates.attach(cell,label,row[key+'Date']);
                change(cell,row,key);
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
            // Sorting, narrowing the radius and paging back often show the same
            // players. Retain at most two pages of rows for the current comparison.
            if(!rowCache||rowCache.model!==model||rowCache.view!==viewName||rowCache.byDistance!==byDistance||rowCache.gain!==gain||
                rowCache.changes!==model.changes||rowCache.scores!==model.scoreChanges||rowCache.stopped!==model.stopped){
                rowCache={model,view:viewName,byDistance,gain,changes:model.changes,scores:model.scoreChanges,stopped:model.stopped,rows:new Map()};
            }
            function drawRows(){
                playerDetails.close();tribeView.close();
                selfRow=null;
                const body=document.createElement('tbody');
                const retained=rowCache.rows;
                for(const row of entries.slice(page*pageSize,(page+1)*pageSize)){
                    const cached=retained.get(row);
                    if(cached){
                        retained.delete(row);retained.set(row,cached);body.append(cached);
                        if(identified&&String(row.id)===String(viewerId))selfRow=cached;
                        continue;
                    }
                    const tr=add('tr',undefined,body);
                    retained.set(row,tr);
                    if(isTribe&&viewer?.ally&&String(viewer.ally)!=='0'&&row.id===String(viewer.ally)){tr.className='lit2';tr.setAttribute('aria-label','Your tribe');tr.tabIndex=-1;selfRow=tr;}
                    else if(!isTribe&&viewer&&row.id===String(viewer.id)){tr.className='lit';tr.setAttribute('aria-label','Your player');tr.tabIndex=-1;selfRow=tr;}
                    else if(!isTribe&&viewer?.ally&&String(viewer.ally)!=='0'&&row.tribe?.id===String(viewer.ally)){tr.className='lit2';tr.setAttribute('aria-label','Your tribe');}
                    const rankCell=add('td',(preview&&!provisional)||row.rank==null?'—':String(row.rank),tr);if(!byDistance&&!performance)change(rankCell,row,'rank');
                    if(!isTribe)scoreCell(row,'points',tr);
                    const nameCell=add('td',undefined,tr);
                    link(nameCell,row,isTribe?'info_ally':'info_player');
                    if(performance){
                        tribeView.draw(tr,nameCell,row);
                        continue;
                    }
                    if(!isTribe&&!preview){
                        playerDetails.attach(nameCell,row);
                        playerTools.attach(rankCell,row);
                    }
                    if(byDistance){
                        const distance=add('td',row.distance.toFixed(2),tr);
                        distance.dataset.role='distance';distance.style.textAlign='right';
                    }
                    if(!isTribe)link(add('td',undefined,tr),row.tribe,'info_ally');
                    const total=add('td',undefined,tr);total.classList.add('nowrap','sg-resource');
                    const amount=add('strong',number(row,'total'),total);
                    if(!preview)add('span',' ('+percentage(row.total,max.total)+')',amount);
                    change(total,row,'total');
                    recordCell(row,'loot','Plundered',tr);
                    const villagePending=preview&&!isTribe&&row.pending?.villages;
                    const villageText=!model.includeVillages?'Not loaded':villagePending?(model.partial?'—':'…'):(preview&&isTribe?'≥ ':'')+row.villages.toLocaleString();
                    const villageDetail=!model.includeVillages?'Village counts not loaded.':villagePending?(model.partial?'Village record unavailable.':'Village record pending.'):isTribe?`Members' village records: ${row.villages.toLocaleString()} · Mixed dates.`:`Village record: ${row.villages.toLocaleString()} · ${row.villagesDate}`;
                    const villages=add('td',villageText,tr);villages.classList.add('nowrap');villages.setAttribute('aria-label',villageDetail);
                    if(!isTribe&&model.includeVillages&&!villagePending)dates.attach(villages,'Villages plundered',row.villagesDate);
                    if(model.includeVillages)change(villages,row,'villages');
                    recordCell(row,'scavenge','Scavenged',tr);
                    if(isTribe)add('td',String(row.members),tr);
                    else for(const key of Object.keys(DEFEATED_PATHS))scoreCell(row,key,tr);
                }
                while(retained.size>pageSize*2)retained.delete(retained.keys().next().value);
                if(!isTribe&&!preview)playerTools.syncRows(body);
                if(table.tBodies.length)table.tBodies[0].replaceWith(body);
                else table.append(body);
                if(!preview)columnPicker.apply(table);
            }
            drawRows();
            const browse=add('div',undefined,controls);browse.style.cssText='display:flex;align-items:center;gap:5px;white-space:nowrap;flex-wrap:wrap;';
            const prev=add('button','Previous',browse);prev.type='button';prev.dataset.action='previous';prev.disabled=page===0;prev.onclick=()=>navigate(page-1);
            const next=add('button','Next',browse);next.type='button';next.dataset.action='next';next.disabled=page+1>=pages;next.onclick=()=>navigate(page+1);
            const sizeLabel=add('label',' Per page ',controls),size=add('select',undefined,sizeLabel);size.dataset.field='page-size';size.name='sg-page-size';
            size.setAttribute('aria-label',isTribe?'Tribes per page':'Players per page');
            for(const count of [25,50,100,250]){const option=add('option',String(count),size);option.value=String(count);}size.value=String(pageSize);size.onchange=()=>{const value=Number(size.value);if([25,50,100,250].includes(value)){pageSize=value;saveSettings();navigate(0,true);}};
            const jump=add('form',undefined,browse);jump.dataset.role='page-jump';jump.style.cssText='display:flex;gap:4px;align-items:center;';jump.autocomplete='off';
            const jumpLabel=add('label',preview&&!model.partial?'Preview page':'Page',jump),input=add('input',undefined,jumpLabel);input.type='number';input.min='1';input.max=String(pages);input.step='1';input.value=String(page+1);input.dataset.field='page-number';input.name='sg-page-number';input.autocomplete='off';input.style.width='4.4em';
            input.setAttribute('aria-label','Go to page');
            const pageCount=add('span','/ '+pages,jump);
            const go=add('button','Go',jump);go.type='submit';go.dataset.action='go';
            browse.append(next);
            for(const button of [prev,next]){
                button.setAttribute('aria-label',button.textContent+' page');
                button.textContent='';
                add('span',button===prev?'‹ Prev':'Next ›',button);
            }
            function updateSelf(){
                viewerIndex=identified?entries.findIndex(row=>row.id===String(viewerId)):-1;
                const viewerHidden=identified&&viewerIndex<0&&allEntries.some(row=>row.id===String(viewerId));
                self.textContent=isTribe?'Find my tribe':'Find me';self.disabled=viewerIndex<0;if(!self.disabled)clearPanelTooltip(self);else self.removeAttribute('title');
                if(self.disabled)self.title=viewerHidden?`${isTribe?'Your tribe':'Your player'} is hidden by the current filters.`:isTribe?(!viewer?.ally||String(viewer.ally)==='0'?'Current tribe identity is unavailable.':preview?'Your tribe has not loaded yet.':'Your tribe is not listed in these records.'):(viewer?.id==null?'Current player identity is unavailable.':preview?'Your player has not loaded yet.':'Your player is not listed in these records.');
            }
            updateSelf();
            jumpToViewer=()=>{
                if(viewerIndex<0)return;
                const row=navigate(Math.floor(viewerIndex/pageSize));
                row?.scrollIntoView?.({block:'center',behavior:'smooth'});row?.focus({preventScroll:true});
            };
            if(search.value!==drafts[viewName])search.value=drafts[viewName];search.placeholder=isTribe?'Tribe tag':'Player or tribe';
            search.setAttribute('aria-label',isTribe?'Search by tribe tag':'Search by player or tribe');
            clearSearch.disabled=!drafts[viewName]&&!queries[viewName]&&!columns.hasFilters(columnView());
            const error=add('span','',controls);error.dataset.role='page-error';error.setAttribute('role','alert');
            jump.noValidate=true;jump.onsubmit=event=>{event.preventDefault();const value=Number(input.value);if(!input.value.trim()||!Number.isInteger(value)||value<1||value>pages){error.textContent=` Enter a whole page number between 1 and ${pages}.`;return;}navigate(value-1);};
            if(restoreSearchFocus){search.focus({preventScroll:true});if(caret[0]!==null)search.setSelectionRange(Math.min(caret[0],search.value.length),Math.min(caret[1],search.value.length));}
            // Keep the sorted/filtered list, heading controls and table attached
            // when only the page or page size changes.
            function navigate(target,resized=false){
                if(!table.isConnected||syncVillage())return;
                columns.close();dates.hide();error.textContent='';
                if(resized)pages=Math.max(1,Math.ceil(entries.length/pageSize));
                target=Math.max(0,Math.min(pages-1,target));
                if(target!==page||resized){
                    page=target;drawRows();tableFit.rowsChanged();
                    prev.disabled=page===0;next.disabled=page+1>=pages;
                    input.max=String(pages);pageCount.textContent='/ '+pages;
                }
                input.value=String(page+1);
                return selfRow;
            }
            // A number field commits on blur between pointer-down and click.
            // Keep the pressed header or page control mounted through that commit.
            if(byDistance)updateRadiusRows=()=>{
                renderedRadius=radius.value;
                maxDistance=validRadius()?radius.valueAsNumber:-1;
                radius.setAttribute('aria-invalid',String(maxDistance<0));
                entries=clipDistance();
                if(!preview)entries=playerTools.order(entries,displayState,columns);
                updateCount();updateSelf();navigate(0,true);refreshPanelTooltips();
            };
            const sorted=headers.find(([key])=>key===(gain||columnState.key));
            const toggle=add('button',preview?'Columns':'Sort & filter · '+(sorted?.[1]||'Rank')+(gain?' gains ↓':columnState.direction==='asc'?' ↑':' ↓')+
                (columnState.filters.size?' · '+columnState.filters.size+' active':''),tableScroll);
            toggle.type='button';toggle.dataset.role='stack-controls';toggle.hidden=true;
            tableScroll.prepend(toggle);
            tableFit.measure(table,headers,toggle);refreshPanelTooltips();return selfRow;
        };
        only.onchange=()=>{tribeOnly=only.checked;page=0;saveSettings();render();};
        continentSelect.onchange=()=>{selectedContinent=continentSelect.value;page=0;render();};
        minimumPoints.onchange=()=>{
            minimumRequested=minimumPoints.checked;
            page=0;render();scheduleWorldAvailability();
        };
        distanceEnabled.onchange=()=>{
            page=0;render();
            if(!radius.disabled){scheduleWorldAvailability();radius.focus();radius.select();}
        };
        const flushRadius=()=>{
            cancelRadius();
            if(panel.isConnected&&!syncVillage()&&!radius.disabled&&radius.value!==renderedRadius)updateRadiusRows?.();
        };
        radius.oninput=()=>{
            cancelRadius();
            radius.setAttribute('aria-invalid',String(!validRadius()));
            if(radius.value!==renderedRadius)radiusTimer=window.setTimeout(flushRadius,175);
        };
        radius.onchange=flushRadius;
        radius.onkeydown=event=>{if(event.key==='Enter'){event.preventDefault();flushRadius();}};
        tribeSelect.onchange=()=>{selectedTribe=tribeSelect.value;page=0;saveSettings();render();};
        view.onchange=()=>{
            if(!model||!['players','tribes','favorites'].includes(view.value))return;
            viewName=view.value;page=0;saveSettings();render();
            if(!radius.disabled||minimumPoints.checked)scheduleWorldAvailability();
        };
        let comparisonEpoch=0;
        function applyComparison(){
            const target=model,version=++comparisonEpoch;
            if(!target?.complete)return;
            const selected=compare.value;
            // Each complete model has immutable observations. Reuse its deltas
            // until a new full/quick save or a cleanup installs a new model.
            const memo=target.comparisons??=new Map();
            function calculate(records,stats){
                const reference=selected==='full'?(target.statsLoadedAt>target.loadedAt?
                    {loadedAt:target.loadedAt,rows:target.fullRows,tribeSnapshot:target.fullTribeSnapshot}:target.previous):stats;
                // Older timed observations separated the roster from scores.
                // Rejoin by ID only when the two timestamps actually match.
                let tribeReference=reference;
                if(selected!=='full'&&stats){
                    tribeReference={loadedAt:stats.loadedAt};
                    if(stats.loadedAt===records?.loadedAt){
                        tribeReference.rows=records.rows;
                        tribeReference.scores=stats.rows;
                    }
                }
                const result={rows:target.rows,tribeReference};
                compareRankingSources(result,records,stats);
                if(selected!=='full'&&!records&&!stats)result.comparisonText='No matching history for this period';
                memo.set(selected,result);
                return result;
            }
            if(selected==='full'&&!memo.has(selected))calculate(target.previous,target.fullScoreBaseline);
            if(memo.has(selected)){Object.assign(target,memo.get(selected));return;}
            target.changes=null;target.scoreChanges=null;target.tribeReference=null;target.comparisonText='Reading history…';target.odHint='';
            const valid=()=>panel.isConnected&&version===comparisonEpoch&&model===target;
            const pending=target.pendingPeriods??=new Map();
            if(!pending.has(selected)){
                pending.set(selected,Promise.resolve().then(()=>cache.readHistory(currentURL,{
                    includeVillages:target.includeVillages,days:Number(selected),
                    fullLoadedAt:target.loadedAt,statsLoadedAt:target.statsLoadedAt,currentRows:target.rows
                })).then(({records,stats})=>calculate(records,stats)).finally(()=>pending.delete(selected)));
            }
            pending.get(selected).then(result=>{
                if(!valid())return;
                Object.assign(target,result);updateSnapshotInfo();render();
            }).catch(()=>{
                if(!valid())return;
                target.comparisonText='Could not read saved history';render();
            });
            return true;
        }
        compare.onchange=()=>{
            if(!model?.complete)return;
            saveSettings();
            // The chosen period determines the entire order in Biggest gains.
            if(playerTools.gain()||tribeView.active())page=0;
            const waiting=applyComparison();
            updateSnapshotInfo();
            if(waiting&&!playerTools.gain()&&!tribeView.active()){
                if(rowCache){
                    rowCache.rows.clear();
                    rowCache.changes=rowCache.scores=null;
                }
                comparison.textContent=model.comparisonText;
                for(const delta of output.querySelectorAll('small[data-role$="-change"]'))delta.remove();
            }else render();
        };
        // A saved Full can follow an unsaved Full. Keep that reference only in
        // this panel, tied to the exact mode and new Full across local restores.
        const unsavedBaselines=new Map();
        const install=prepared=>{
            model=prepared;distanceOrder=null;
            if(model.complete){
                if(model.loadedAt>=unsavedPartials.get(model.includeVillages)?.loadedAt)unsavedPartials.delete(model.includeVillages);
                if(partialResult&&model.loadedAt>=partialResult.loadedAt&&model.includeVillages===partialResult.includeVillages)setPartial(null);
                const target=pendingSave?.source;
                if(target?.includeVillages===model.includeVillages&&
                    (model.loadedAt>target.loadedAt||model.loadedAt===target.loadedAt&&model.statsLoadedAt>target.statsLoadedAt))pendingSave=null;
                if(model.saveNotice||lastComplete?.saveNotice===cacheNotice.textContent)notice(model.saveNotice||'');
                if(model.saved&&model.previous?.saved===false)unsavedBaselines.set(model.includeVillages,{loadedAt:model.loadedAt,previous:model.previous});
                else unsavedBaselines.delete(model.includeVillages);
                refreshReport.setSnapshot(model);
                model.fullScoreBaseline=fullScoreBaseline(model);
                lastComplete=model;
                if(partialResult&&!preferComplete)model=preparePartial();
            }
            diagnostics.show(model);applyComparison();updateSnapshotInfo();updateToday();render();updateActions();
        };
        function preparePartial(){
            const {rows,includeVillages,loadedAt}=partialResult;
            const stats=lastComplete?.includeVillages===includeVillages&&lastComplete.statsLoadedAt>=loadedAt?lastComplete:null;
            const {players,verified}=provisionalRanking(rows);
            const visible=stats?overlayScores(players,stats.rows):players;
            return prepare(visible,{partial:true,verified,stopped:true,complete:false,saved:false,loadedAt,
                statsLoadedAt:stats?.statsLoadedAt??null,includeVillages});
        }
        function displayPartial(){
            install(preparePartial());
        }
        showPartial.onclick=()=>{
            if(showPartial.disabled||!panel.isConnected||!partialResult||!lastComplete)return;
            page=0;
            preferComplete=Boolean(model?.partial);
            if(preferComplete)install(lastComplete);
            else displayPartial();
        };
        const stop=()=>{
            clearTicker();refreshReport.cancel();
            controller?.abort();todayController?.abort();continentController?.abort();editionControls.abort();
            if(panel.isConnected&&todayPhase==='loading')setToday('unavailable',null,'Today loading was cancelled.');
        };
        cancel.onclick=stop;
        close.onclick=()=>{editionControls.close();dispose();panel.remove();};
        const readMap=async signal=>{
            await waitForPanelPace(signal);aborted(signal);
            const index=await continentLoader({url:new URL('/map/village.txt',currentURL).href,fetch:sharedFetch,signal,pace:()=>waitForPanelPace(signal)});
            aborted(signal);checkActiveGameAccess(document);return index;
        };
        // Keep only completed data from the latest collection in this panel.
        // Partial reads, cancelled writes and superseded snapshots are never queued.
        function retainSave(signal,source,parts){
            if(signal.aborted||!panel.isConnected)return;
            pendingSave??={startedAt:collectionStarts.get(signal),source};
            Object.assign(pendingSave,parts);
        }
        async function saveRanking(action,source,signal){
            const {rows,loadedAt,includeVillages,tribeSnapshot}=source;
            const options={signal,startedAt:collectionStarts.get(signal),includeVillages,tribeRoster:tribeSnapshot?.roster};
            if(action==='quick'){
                await cache.writeQuick(currentURL,rows,source.statsLoadedAt,{...options,fullLoadedAt:loadedAt});
            }else{
                const written=await cache.write(currentURL,rows,loadedAt,{...options,complete:true});
                if(written&&Object.hasOwn(written,'previous')){
                    const stored=matchingPrevious({complete:true,includeVillages,previous:written.previous});
                    const local=source.previous;
                    const useLocal=local?.saved===false&&local.loadedAt<loadedAt&&local.loadedAt>(stored?.loadedAt||0);
                    source.previous=useLocal?local:stored;
                }
            }
            source.saved=true;
            tabs.send(action);
        }
        async function saveTribeMap(source,signal){
            if(!cache.writeTribeMap||!source.tribeSnapshot?.positions)return;
            const {loadedAt,positions}=source.tribeSnapshot;
            try{
                // false means the matching observation is no longer available.
                source.tribeMapUnsaved=!await cache.writeTribeMap(currentURL,{includeVillages:source.includeVillages,loadedAt,positions,signal});
            }catch{
                source.tribeMapUnsaved=true;
                retainSave(signal,source,{tribe:true});
            }
        }
        async function publishMap(index,loadedAt,signal,ranking,source=ranking){
            ++continentVersion;
            refreshReport.stage('saving');
            let failure;
            try{
                await continentCache.write(currentURL,index,loadedAt,{signal,startedAt:collectionStarts.get(signal)});
                // A map-only refresh must never change historical ownership.
                // A failed optional history write does not invalidate the saved map.
                if(source?.tribeSnapshot&&index.positions&&!signal.aborted){
                    source.tribeSnapshot={...source.tribeSnapshot,positions:index.positions};
                    if(source.saved)await saveTribeMap(source,signal);
                }
                tabs.send('map');refreshReport.finish();
            }catch(error){
                failure=error;
                refreshReport.finish(error);
                if(error.code==='STALE_MAP_SNAPSHOT')pendingSync.add('map');
                else retainSave(signal,source,{map:{index,loadedAt}});
            }
            if(!panel.isConnected)return !failure;
            if(!failure)mapWarning.remove();
            // Do not change distances or clear filters for a cancelled or
            // superseded map. Quick statistics have already committed separately.
            if(!failure||(!signal.aborted&&failure.code!=='STALE_MAP_SNAPSHOT')){
                continentIndex={...index,loadedAt};continentPhase='ready';continentError='';page=0;
            }
            if(ranking)install(ranking);
            else {updateSnapshotInfo();render();}
            if(failure){
                if(signal.aborted)throw failure;
                continentError='Not saved: '+failure.message;
                syncMapStatus();
            }
            return !failure;
        }
        retrySave.onclick=async()=>{
            if(!panel.isConnected||!pendingSave||retrySave.disabled||isBusy()||restoring)return;
            const job=pendingSave;
            saveController=new AbortController();
            const {signal}=saveController;
            // Keep the original start for the cross-tab ordering checks. This
            // operation has no network path and never touches world admission.
            collectionStarts.set(signal,job.startedAt);
            updateActions();
            try{
                if(job.primary){
                    const source={...job.source,saveNotice:null,comparisons:null,pendingPeriods:null};
                    if(job.primary==='quick')source.previous=lastComplete.previous;
                    await saveRanking(job.primary,source,signal);
                    if(job.primary==='full')refreshReport.updateSave(job.startedAt,'primary');
                    else if(!job.map)refreshReport.updateSave(job.startedAt,'staleMap');
                    if(signal.aborted)return;
                    unsavedRankings.delete(source.includeVillages);
                    status.textContent=job.primary==='full'?'Ranking saved.':'Statistics saved.';
                    job.source=source;
                    job.primary=null;
                    install(source);
                    // The map may already have committed after the Full write failed.
                    if(source.tribeSnapshot?.positions)job.tribe=true;
                }
                if(job.map){
                    const {index,loadedAt}=job.map;
                    job.map=null;
                    const saved=await publishMap(index,loadedAt,signal,null,job.source);
                    if(signal.aborted)return;
                    refreshReport.updateSave(job.startedAt,saved?'map':job.map?'storage':'staleMap');
                }else if(job.tribe){
                    job.tribe=false;
                    await saveTribeMap(job.source,signal);
                    if(!signal.aborted)render();
                }
                if(!job.map&&!job.tribe)pendingSave=null;
            }catch(error){
                if(signal.aborted)return;
                if(error.code==='STALE_RANKING_SNAPSHOT'){
                    pendingSave=null;
                    refreshReport.updateSave(job.startedAt,'stale');
                    status.textContent='Saved ranking changed.';
                    await restoreCached(false,true,'stale');
                }else status.textContent='Could not save locally. Check browser storage and try again.';
            }finally{
                saveController=null;
                if(panel.isConnected)updateActions();
            }
        };
        const refreshContinents=async(runController,active,source)=>{
            ++continentVersion;continentPhase='loading';continentError='';syncMapStatus();
            try{
                const index=await readMap(runController.signal);
                if(!active())return 'cancelled';
                const saved=await publishMap(index,Date.now(),runController.signal,null,source);
                return saved?'saved':'unsaved';
            }catch(error){
                refreshReport.finish(error);
                if(active()||panel.isConnected&&runController.signal.aborted){
                    continentPhase=continentIndex?'ready':'idle';
                    continentError=(continentIndex?'Stale · ':'')+(runController.signal.aborted?'Continent loading cancelled.':'Continent load failed: '+error.message);
                }
                return runController.signal.aborted?'cancelled':'failed';
            }
            finally{if(panel.isConnected){if(continentPhase==='loading')continentPhase=continentIndex?'ready':'idle';syncMapStatus();}}
        };
        quick.onclick=async()=>{
            if(isBusy()||worldBlocked()||!panel.isConnected||!quickReady()||!approved('quick'))return;
            const run=controller=new AbortController();
            notice('');updateActions();
            try{await refreshSavedPlayers(run,++epoch,false);}
            finally{
                if(collection)await leaveCollection();
                if(controller===run)controller=null;
                if(panel.isConnected)updateActions();
            }
        };
        // Full can still use its six scheduled exports on the verified saved
        // roster. Share Quick's preflight, strict joins, writes and cancellation.
        async function refreshSavedPlayers(run,version,fallback,retryIn=0){
            const source=lastComplete,signal=run.signal;
            const active=()=>panel.isConnected&&version===epoch&&controller===run&&!signal.aborted;
            const prefix=fallback?'Ranking incomplete. Quick Refresh · ':'';
            const progress=name=>{if(active())status.textContent=prefix+'Refreshing '+name+'…';};
            if(fallback){refreshReport.fallback();progress('saved players');}
            let committed=false;
            try{
                if(retryIn>0){
                    const until=window.performance.now()+retryIn;
                    while(retryIn>0){
                        await pause(Math.ceil(retryIn),signal);
                        retryIn=until-window.performance.now();
                    }
                }
                if(needsPanelPace())await waitForPanelPace(signal);
                try{
                    await cache.checkQuick(currentURL,{includeVillages:source.includeVillages,fullLoadedAt:source.loadedAt,signal});
                }catch(error){
                    if(signal.aborted)throw error;
                    pendingSync.add('scores');
                    if(fallback)throw error;
                    notice('Saved ranking changed or is unavailable. No hourly refresh used. '+error.message);
                    return;
                }
                aborted(signal);
                if(!active()||!modeMatches())return;
                worldPage(signal);
                if(!fallback)await claimWorldRefresh(signal,'quick');
                const {rows,tribeRoster}=await collectPlayerScores(source.fullRows,{
                    signal,pace:()=>waitForPanelPace(signal),fetch:sharedFetch,url:currentURL,progress,strict:true
                });
                if(!rows.some(row=>PLAYER_SNAPSHOT_SCORES.some(key=>validSnapshotScore(row[key])))){
                    throw new Error('The public files contain no scores for the saved players.');
                }
                progress('village map');refreshReport.stage('map');
                const index=await readMap(signal);
                if(!active())return;
                const loadedAt=Date.now();
                progress('saved statistics');refreshReport.stage('saving');
                const ranking=prepare(rows,{complete:true,cached:source.cached,loadedAt:source.loadedAt,saved:false,includeVillages:source.includeVillages,
                    previous:source.previous,fullRows:source.fullRows,statsLoadedAt:loadedAt,tribeSnapshot:{roster:tribeRoster,loadedAt}});
                collection?.check?.();
                try{await saveRanking('quick',ranking,signal);}
                catch(error){
                    if(error.code!=='STALE_RANKING_SNAPSHOT')retainSave(signal,ranking,{primary:'quick',map:{index,loadedAt}});
                    throw error;
                }
                committed=true;refreshReport.primary(true);
                if(!panel.isConnected||epoch!==version||controller!==run)return;
                if(signal.aborted){
                    install(ranking);
                    showCollectionResult('Statistics saved.','Map update cancelled.');
                    return;
                }
                const mapSaved=await publishMap(index,loadedAt,signal,ranking);
                if(panel.isConnected&&epoch===version){
                    const count=rows.length.toLocaleString()+(rows.length===1?' player':' players');
                    if(mapSaved)status.textContent='Updated statistics and map · '+count;
                    else showCollectionResult('Statistics saved.','Map not saved.',' '+count);
                }
            }catch(error){
                refreshReport.finish(error);
                if(error.code==='STALE_RANKING_SNAPSHOT')pendingSync.add('scores');
                if(panel.isConnected&&epoch===version){
                    if(committed)showCollectionResult('Statistics saved.','Map save interrupted.');
                    else status.textContent=(signal.aborted?'Quick Refresh cancelled.':'Quick Refresh failed. '+error.message)+' Saved data unchanged.';
                }
            }
        }
        continentRefresh.onclick=async()=>{
            if(isBusy()||worldBlocked()||!panel.isConnected)return;
            if(EDITION.worldRefreshInterval&&!lastComplete){continentError='Load rankings first; their collection includes map data.';syncMapStatus();return;}
            if(!approved('map'))return;
            const runController=new AbortController();continentController=runController;updateActions();
            const active=()=>panel.isConnected&&continentController===runController&&!runController.signal.aborted;
            try{
                if(needsPanelPace())await waitForPanelPace(runController.signal);
                worldPage(runController.signal);
                if(EDITION.worldRefreshInterval)await claimWorldRefresh(runController.signal,'map');
                await refreshContinents(runController,active);
            }catch(error){
                if(panel.isConnected){continentError=error.message;syncMapStatus();}
            }finally{
                if(collection)await leaveCollection();
                if(continentController===runController)continentController=null;
                if(panel.isConnected)updateActions();
            }
        };
        const startToday=async()=>{
            if(isBusy()||!panel.isConnected||serverPause.blocked()||!checkTodayContext())return;
            const runEpoch=epoch,token=++todayEpoch,runController=new AbortController();todayController=runController;todayEnabled=true;setToday('loading');updateActions();
            const current=()=>panel.isConnected&&epoch===runEpoch&&todayEpoch===token&&todayController===runController&&!runController.signal.aborted;
            try{
                if(needsPanelPace())await waitForPanelPace(runController.signal);
                aborted(runController.signal);
                if(acquireCollection)await enterCollection(runController.signal);
                if(!checkTodayContext())return;
                const data=await todayLoader({url:window.location.href,delay:requestDelay,fetch:fetchToday,onServerDay,parseHTML:html=>new window.DOMParser().parseFromString(html,'text/html'),signal:runController.signal,clock:()=>window.performance.now()});
                if(current())setToday('ready',data);
            }catch(error){
                // Cancel already settled the display and replayed the pending page score.
                if(current())setToday('unavailable',null,error.message);
            }
            finally{
                if(collection)await leaveCollection();
                if(todayController===runController)todayController=null;
                if(panel.isConnected&&epoch===runEpoch&&todayEpoch===token)updateActions();
            }
        };
        todayRefresh.onclick=startToday;
        async function resourceReference(includeVillages,signal){
            if(!lastComplete||lastComplete.includeVillages!==includeVillages)return lastComplete?.fullRows;
            // Keep the selected ranking on screen. Only shared resource coverage
            // can come from the other setting, including a newer unsaved Full.
            const local=unsavedRankings.get(!includeVillages);
            const fullAfter=Math.max(lastComplete.loadedAt,local?.loadedAt??0);
            const other=await cache.read(currentURL,{includeVillages:!includeVillages,fullAfter,signal});
            if(other?.loadedAt>fullAfter)return other.rows;
            return local?.loadedAt>lastComplete.loadedAt?local.rows:lastComplete.fullRows;
        }
        const startLoad=async()=>{
            if(isBusy()||worldBlocked()||!panel.isConnected||!approved('full'))return;
            const runEpoch=++epoch,runIncludeVillages=includeVillages.checked;notice(lastComplete?.saveNotice||'');refreshing=Boolean(lastComplete);
            const todayToken=++todayEpoch,todayValues=new Map();let todayFailed=false;setToday('loading');
            controller=new AbortController();const runController=controller,startedAt=window.performance.now();updateActions();updateSnapshotInfo();
            const elapsed=()=>formatDuration(window.performance.now()-startedAt);let progressText=refreshing?'Refreshing rankings.':'Starting ranking load.';
            const ownsPanel=()=>panel.isConnected&&epoch===runEpoch&&controller===runController;
            const active=()=>ownsPanel()&&!runController.signal.aborted;
            // Keep the previous verified result separate from live previews.
            // A retry can stop before it produces a replacement.
            let priorPartial=null;
            const stopped=(error,discardPreview=false)=>{
                refreshReport.finish(error);
                if(!ownsPanel())return;
                if(!lastComplete&&priorPartial){
                    setPartial(priorPartial);
                    displayPartial();
                }else if(!lastComplete&&discardPreview){
                    model=null;distanceOrder=null;
                    diagnostics.show(null);render();
                }else if(model&&!model.complete)model.stopped=true;
                updateSnapshotInfo();
                const retained=model?.partial?' Previous partial results remain displayed.':
                    lastComplete?' Previous complete snapshot remains displayed.':
                    model?' Incomplete preview remains displayed. No complete snapshot was saved.':'';
                const reason=runController.signal.aborted?`Cancelled after ${elapsed()}.`:
                    discardPreview?'No verified rows remain after checking the ranking. No ranking was saved.':
                    `No ranking produced after ${elapsed()}. ${error.message}`;
                status.textContent=reason+retained;
            };
            const updateStatus=()=>{if(active())status.textContent=`${progressText} Elapsed: ${elapsed()}.`;};
            clearTicker();ticker=window.setInterval(updateStatus,1000);updateStatus();
            try {
                const signal=runController.signal;
                if(needsPanelPace())await waitForPanelPace(signal);
                const url=worldPage(signal);
                let previousResources;
                // A tab can miss a notification while suspended. Reconcile
                // with storage before committing the hourly start.
                if(EDITION.worldRefreshInterval){
                    progressText='Checking saved rankings.';updateStatus();
                    await restoreCached(false,true,null,runController);
                    aborted(signal);
                    if(!active())return;
                    if(rankingReadError)throw new Error('Could not verify the saved ranking. No hourly refresh used');
                    try{previousResources=await resourceReference(runIncludeVillages,signal);}
                    catch(error){throw new Error('Could not verify the saved resource records. No hourly refresh used',{cause:error});}
                    aborted(signal);
                    if(!active())return;
                    refreshing=Boolean(lastComplete);
                    await claimWorldRefresh(signal,'full');
                }
                if(!lastComplete){
                    priorPartial=partialResult;
                    setPartial(null);model=null;render();snapshotInfo.hidden=true;
                }
                const previousRows=lastComplete?.includeVillages===runIncludeVillages?lastComplete.fullRows:undefined;
                const options={url,allowPartial:true,previousRows,previousResources,includeVillages:runIncludeVillages,delay:requestDelay,concurrency:requestMaximum,fetch:sharedFetch,parseHTML:html=>new window.DOMParser().parseFromString(html,'text/html'),signal:runController.signal,onFirstPage:({type,document:sourceDocument})=>{
                    if(!active()||todayEpoch!==todayToken||todayFailed||!TYPES.includes(type)||!checkTodayContext())return;
                    try{
                        const part=parsePersonalToday(sourceDocument,type);
                        onServerDay(part.date);
                        todayValues.set(type,part);todayEnabled=true;updateToday();
                        if(todayValues.size===TYPES.length)setToday('ready',pairPersonalToday(todayValues));
                    }catch(error){todayFailed=true;setToday('unavailable',null,error.message);}
                },onProgress:p=>{
                    const count=(pages,total)=>total==null?pages+(pages===1?' page':' pages'):pages+' of '+total;
                    const sources=p.categoryProgress??[{type:p.type,pages:p.pages,total:p.totalPages}];
                    const counts=sources.map(item=>CATEGORY_NAMES[item.type]+': '+count(item.pages||0,item.total??item.totalPages)+
                        (item.done?' (complete)':'')).join(' · ');
                    progressText='Loading — '+counts+' · overall '+count(p.overallPages||0,p.overallTotalPages)+'.';
                    updateStatus();
                }};
                if(!lastComplete)options.onPreview=snapshot=>{if(active()&&snapshot.complete===false){install(prepare(snapshot.rows,{complete:false,cached:false,loadedAt:null,stopped:false,includeVillages:runIncludeVillages}));}};
                let rows=await loader(options);aborted(runController.signal);if(!active())return;
                // Resource-only world loads still need one personal village page, not its full ranking.
                if(!runIncludeVillages&&!todayFailed&&todayValues.has('scavenge')&&todayValues.has('loot_res')&&!todayValues.has('loot_vil')&&checkTodayContext()){
                    refreshReport.stage('today');progressText='Loading your villages plundered today.';updateStatus();
                    try{
                        if(needsPanelPace())await waitForPanelPace(runController.signal);
                        aborted(runController.signal);
                        const data=await todayLoader({url,delay:requestDelay,initialValues:todayValues,fetch:fetchToday,onServerDay,parseHTML:html=>new window.DOMParser().parseFromString(html,'text/html'),signal:runController.signal,clock:()=>window.performance.now()});
                        if(active()&&todayEpoch===todayToken)setToday('ready',data);
                    }catch(error){
                        if(runController.signal.aborted||stopsCollection(error))throw error;
                        todayFailed=true;
                        if(active()&&todayEpoch===todayToken)setToday('unavailable',null,error.message);
                    }
                }
                aborted(runController.signal);if(!active())return;
                refreshReport.stage('statistics');
                const scores=await collectPlayerScores(rows,{
                    signal:runController.signal,pace:()=>waitForPanelPace(runController.signal),fetch:sharedFetch,url:currentURL,
                    progress:label=>{progressText='Loading '+label+'.';updateStatus();}
                });
                const unavailable=scores.unavailable;rows=scores.rows;
                aborted(runController.signal);if(!active())return;
                const baseline=lastComplete?.complete&&lastComplete.includeVillages===runIncludeVillages?{rows:lastComplete.fullRows,loadedAt:lastComplete.loadedAt,includeVillages:runIncludeVillages,saved:lastComplete.saved,
                    tribeSnapshot:lastComplete.tribeSnapshot?.loadedAt===lastComplete.loadedAt?lastComplete.tribeSnapshot:lastComplete.fullTribeSnapshot??null}:null;
                const loadedAt=Date.now(),prepared=prepare(rows,{complete:true,cached:false,loadedAt,saved:false,includeVillages:runIncludeVillages,previous:baseline,
                    tribeSnapshot:scores.tribeRoster?{loadedAt,roster:scores.tribeRoster}:null});
                checkActiveGameAccess(document);
                collection?.check?.();
                refreshReport.stage('saving');progressText='Saving complete ranking snapshot.';updateStatus();
                try {
                    await saveRanking('full',prepared,runController.signal);
                }
                catch(error){
                    if(error.code==='STALE_RANKING_SNAPSHOT'){pendingSync.add('scores');throw error;}
                    if(runController.signal.aborted)throw error;
                    retainSave(runController.signal,prepared,{primary:'full'});
                    prepared.saveNotice=`Cache could not be saved: ${error.message}. Fresh results are available; any previous saved snapshot remains unchanged.`;
                }
                refreshReport.primary(prepared.saved,unavailable.length>0,runIncludeVillages);
                if(!panel.isConnected||epoch!==runEpoch||controller!==runController)return;
                // The ranking transaction may have committed just before Cancel.
                // Reflect it immediately without starting the map request.
                if(!prepared.saved)aborted(runController.signal);
                // A previously empty mode can still have the other mode's
                // partial on screen. Leave that result in its own cache.
                if(partialResult&&partialResult.includeVillages!==runIncludeVillages)setPartial(null);
                refreshing=false;install(prepared);
                const rankingStatus=prepared.saved?'Ranking saved.':'Ranking ready but not saved.';
                // Keep progress visible through the map write even in Tribes,
                // where the separate continent status is hidden.
                progressText=rankingStatus+' Updating the map…';
                updateStatus();
                const mapResult=runController.signal.aborted?'cancelled':await refreshContinents(runController,active,prepared);
                if(!panel.isConnected||epoch!==runEpoch||controller!==runController)return;
                if(mapResult==='cancelled'){
                    showCollectionResult(rankingStatus,'Map update cancelled.');
                    return;
                }
                const mapNotice=mapResult==='saved'?'':mapResult==='unsaved'?'Map not saved.':'Map update failed.';
                const count=rows.length.toLocaleString()+(rows.length===1?' player':' players');
                showCollectionResult(`Complete: ${count}.`,mapNotice,
                    ` Loaded in ${elapsed()} (${requestDelay} ms interval; max ${requestMaximum} requests).${unavailable.length?' '+unavailable.join(' '):''}`);
            } catch(error) {
                clearTicker();refreshing=false;
                if(error.code==='INCOMPLETE_RANKING'&&active()&&collectionStarts.has(runController.signal)){
                    if(error.partial?.rows.length){
                        const partial={...error.partial,loadedAt:Date.now()};
                        // A storage failure must never prevent the admitted Quick fallback.
                        let saved=false;
                        try{saved=await cache.writePartial?.(currentURL,partial,{signal:runController.signal});}
                        catch{/* Keep the verified rows available in this panel. */}
                        if(saved)tabs.send('partial');
                        if(!ownsPanel())return;
                        // Cancel can race the IndexedDB commit. Only a committed
                        // result may replace the old one after cancellation.
                        if(runController.signal.aborted&&!saved)return stopped(error,true);
                        const result={...partial,saved};
                        if(saved)unsavedPartials.delete(runIncludeVillages);
                        else unsavedPartials.set(runIncludeVillages,result);
                        setPartial(result);
                        page=0;displayPartial();
                        if(runController.signal.aborted){
                            updateSnapshotInfo();
                            status.textContent='Cancelled after saving partial results.';
                            return;
                        }
                    }else if(error.unverified&&!lastComplete){
                        // The boundary check discarded every row in the live preview.
                        return stopped(error,true);
                    }
                    updateSnapshotInfo();
                    if(quickReady()&&!serverPause.blocked()&&checkTodayContext()){
                        await refreshSavedPlayers(runController,runEpoch,true,error.retryIn);
                        return;
                    }
                    if(error.partial?.rows.length){
                        refreshReport.finish(error);
                        status.textContent=lastComplete?'Previous complete snapshot retained.':'No complete ranking was saved.';
                        return;
                    }
                }
                stopped(error);
            } finally {
                clearTicker();
                if(collection)await leaveCollection();
                if(panel.isConnected&&epoch===runEpoch&&todayEpoch===todayToken&&todayPhase==='loading')setToday('unavailable',null,'All current-day scores were not available from this load.');
                if(controller===runController)controller=null;
                updateActions();
            }
        };
        load.onclick=startLoad;refresh.onclick=startLoad;
        (document.getElementById('content_value')||document.body).prepend(panel);
        const savedToday=todayCache.read();
        if(savedToday)setToday('ready',{...savedToday,cached:true});
        // The game clock keeps advancing even on an old ranking page. Only
        // subsequent changes to its native score can update a restored row.
        let opening=true;
        // The document may outlive a player or sitter switch. Do not reuse the
        // old native score on relaunch. A changed native score is still eligible.
        let needsChange=document[nativeOwner]&&!document[nativeOwner]();
        if(needsChange)invalidateNativeToday(document);
        // A placeholder may resolve while this panel is closed. Remember its
        // owner even before a numeric score is available.
        else if(nativeTodayContext)document[nativeOwner]=todayCache.sameContext;
        const stopObservation=observePageToday(window,panel,(part,replayed)=>{
            // A placeholder can resolve after opening with the same old value.
            const initial=opening||replayed;
            if(!checkTodayContext())return false;
            if(needsChange){needsChange=false;return false;}
            document[nativeOwner]=todayCache.sameContext;
            if(!initial||todayPhase==='idle')acceptPageScore(part,initial);
        });
        window.addEventListener('focus',checkTodayContext);
        const stopToday=()=>{
            window.removeEventListener('focus',checkTodayContext);
            stopObservation();
        };
        opening=false;
        updateActions();
        function invalidateHistory(previous){
            // A new model also invalidates pending reads and memoized periods.
            install({...lastComplete,previous,comparisons:null,pendingPeriods:null});
        }
        // Keep only the unsaved full reading for each mode, without retaining its
        // rendered rows, comparison cache or pending history reads.
        const unsavedRankings=new Map();
        // Retry failed local reads on focus. Full also needs a verified baseline.
        let rankingReadError='',mapReadError='';
        function showSnapshot(snapshot){
            const {rows:fullRows,quick,loadedAt,previous}=snapshot;
            const saved=snapshot.saved!==false,rows=quick?overlayScores(fullRows,quick.rows):fullRows;
            // A Quick uses its own stored tribe roster. Keep the local Full roster
            // only as the reference for the comparison with that newer reading.
            install(prepare(rows,{complete:true,cached:saved,loadedAt,saved,includeVillages:snapshot.includeVillages!==false,
                previous,fullRows,statsLoadedAt:quick?.loadedAt,saveNotice:snapshot.saveNotice,
                tribeSnapshot:quick?null:snapshot.tribeSnapshot,fullTribeSnapshot:quick?snapshot.tribeSnapshot:null}));
            status.textContent=model.partial?'Previous complete snapshot retained.':rows.length.toLocaleString()+(rows.length===1?' player':' players');
        }
        const restoreCached=async(startup=false,fromTab=false,cleanup=null,owner=null)=>{
            const hydrationEpoch=epoch,version=++restoreVersion;
            const current=()=>panel.isConnected&&version===restoreVersion&&epoch===hydrationEpoch&&controller===owner&&!owner?.signal.aborted;
            let requested=cleanup?lastComplete.includeVillages:includeVillages.checked;
            if(lastComplete){
                const {includeVillages,fullRows,rows,loadedAt,statsLoadedAt,previous,saved,saveNotice,tribeSnapshot,fullTribeSnapshot}=lastComplete;
                if(saved)unsavedRankings.delete(includeVillages);
                else unsavedRankings.set(includeVillages,{includeVillages,rows:fullRows,loadedAt,previous,saved,saveNotice,
                    tribeSnapshot:fullTribeSnapshot??tribeSnapshot,quick:statsLoadedAt>loadedAt?{rows,loadedAt:statsLoadedAt}:null});
            }
            restoring=true;updateActions();
            try {
                let saved=await cache.read(currentURL,{includeVillages:requested,signal:owner?.signal});
                if(!current())return;
                // A failed partial read cannot block a Full or change the hourly gate.
                const readPartial=async mode=>{
                    const local=partialResult?.includeVillages===mode?partialResult:unsavedPartials.get(mode)??null;
                    try{
                        const stored=await cache.readPartial?.(currentURL,{includeVillages:mode,signal:owner?.signal});
                        if(stored&&(!local||stored.loadedAt>local.loadedAt))return {...stored,saved:true};
                    }catch{/* Complete rankings are independently usable. */}
                    return local;
                };
                // History cleanup touches only complete readings. Finish its
                // reconciliation before the next cleanup notification arrives.
                let partial=cleanup?partialResult:await readPartial(requested);
                if(!current())return;
                // The selected mode can be an empty preference for the next Full
                // Refresh. Continue synchronizing the ranking still on screen.
                const fallback=lastComplete?.includeVillages??!requested;
                if(!cleanup&&(startup||fromTab)&&!saved&&!unsavedRankings.has(requested)&&requested!==fallback){
                    requested=fallback;
                    saved=await cache.read(currentURL,{includeVillages:requested,signal:owner?.signal});
                    if(!current())return;
                    if(!partial)partial=await readPartial(requested);
                    if(!current())return;
                }
                if(rankingReadError&&cacheNotice.textContent===rankingReadError)notice(lastComplete?.saveNotice||'');
                rankingReadError='';
                // Scoped cleanup already invalidated this model before the read.
                // A legacy notice still needs to refresh same-time comparisons.
                let refreshHistory=cleanup==='legacy'||cleanup==='stale';
                const local=unsavedRankings.get(requested);
                if(local&&(!saved||local.loadedAt>=saved.loadedAt)){
                    // Clearing retains the saved full, which can still be the
                    // reference for a more recent unsaved result.
                    if(saved&&!saved.previous&&local.previous?.saved!==false&&local.previous?.loadedAt<saved.loadedAt){
                        local.previous=null;refreshHistory=true;
                    }
                    // Another tab can run Quick against the last stored Full while
                    // this panel has newer resource records that failed to save.
                    // Keep the Full intact. Only statistics share the Quick date.
                    const quick=saved?.quick;
                    if(quick?.loadedAt>(local.quick?.loadedAt??local.loadedAt)){
                        const ids=new Set(local.rows.map(row=>row.id));
                        if(quick.rows.some(row=>ids.has(row.id)&&PLAYER_SNAPSHOT_SCORES.some(key=>validSnapshotScore(row[key])))){
                            local.quick=quick;
                            local.saveNotice='Resource records are not saved. Showing newer saved statistics for matching players.';
                        }else{
                            local.saveNotice='Resource records are not saved. The newer Quick Refresh had no matching scores.';
                            refreshHistory=true;
                        }
                    }
                    saved=local;
                }else if(saved){
                    unsavedRankings.delete(requested);
                    const memory=unsavedBaselines.get(requested);
                    if(memory&&memory.loadedAt===saved.loadedAt)saved={...saved,previous:memory.previous};
                }
                const fullForPartial=partial?.includeVillages===requested?saved:lastComplete;
                if(partial&&fullForPartial?.includeVillages===partial.includeVillages&&fullForPartial.loadedAt>=partial.loadedAt)partial=null;
                const changed=partialResult!==partial&&Boolean(saved||partial);
                if(changed)setPartial(partial);
                // A new partial can arrive on its own, without a new Full or
                // Quick. If both changed, install the new baseline first.
                const showChangedPartial=()=>{
                    if(!changed)return;
                    page=0;
                    if(partial){
                        displayPartial();
                        status.textContent=lastComplete?'Previous complete snapshot retained.':'No complete ranking was saved.';
                    }else if(model?.partial&&lastComplete)install(lastComplete);
                };
                if(!saved)return showChangedPartial();
                if(lastComplete&&lastComplete.includeVillages===(saved.includeVillages!==false)){
                    // A cleanup queued during Full Refresh may predate the new
                    // snapshot. Reconcile its previous reading even on a later
                    // focus retry, when the original cleanup hint is gone.
                    if(saved.previous?.loadedAt!==lastComplete.previous?.loadedAt)refreshHistory=true;
                    const full=saved.loadedAt-lastComplete.loadedAt;
                    const scores=(saved.quick?.loadedAt||saved.loadedAt)-(lastComplete.statsLoadedAt||lastComplete.loadedAt);
                    if(full<0||full===0&&(scores<0||scores===0&&!refreshHistory))return showChangedPartial();
                }
                showSnapshot(saved);
            } catch(error){
                if(current()){
                    const local=unsavedRankings.get(requested);
                    if(local&&requested!==lastComplete?.includeVillages)showSnapshot(local);
                    rankingReadError=`Saved rankings unavailable: ${error.message} Refocus this tab or use Full Refresh to retry.`;
                    notice(rankingReadError);
                }
            }
            finally{
                if(version===restoreVersion){
                    restoring=false;
                    if(panel.isConnected){
                        if(!status.textContent)status.textContent='Load rankings to calculate totals.';
                        updateActions();
                    }
                }
            }
        };
        includeVillages.onchange=()=>{if(isBusy())return;saveSettings();epoch++;updateSnapshotInfo();restoreCached();};
        diagnostics.clear.onclick=async()=>{
            if(isBusy()||restoring||diagnostics.clear.disabled||!panel.isConnected||!modeMatches())return;
            const {includeVillages:mode,saved}=lastComplete,loadedAt=diagnostics.storedAt;
            if(!window.confirm('Delete older comparison history for this world with village counts '+(mode?'on':'off')+
                '? This cannot be undone. Your latest saved ranking, latest Quick scores, map, Today and cooldown will stay.'+
                (saved?'':' Your newer unsaved ranking will stay in this open panel only.')))return;
            let quick;
            cleaning=true;updateActions();
            try{
                quick=await cache.clearHistory(currentURL,{includeVillages:mode,fullLoadedAt:loadedAt});
            }catch(error){
                if(error.code==='STALE_RANKING_SNAPSHOT')pendingSync.add('scores');
                diagnostics.feedback.textContent='History unchanged. '+error.message;
                return;
            }finally{cleaning=false;if(panel.isConnected)updateActions();}
            tabs.send(mode?'cleanup:villages':'cleanup:resources');
            if(panel.isConnected){
                if(!saved){
                    const prior=lastComplete.previous;
                    invalidateHistory(prior&&(prior.saved===false||prior.loadedAt===loadedAt)?prior:null);
                }else if(quick?.loadedAt>(lastComplete.statsLoadedAt||loadedAt)){
                    showSnapshot({includeVillages:mode,rows:lastComplete.fullRows,loadedAt,quick});
                }else invalidateHistory(null);
                diagnostics.feedback.textContent='Older history cleared.';
            }
        };
        const restoreMap=async()=>{
            const version=continentVersion;
            try{
                const saved=await continentCache.read(currentURL);
                if(version===continentVersion&&panel.isConnected&&mapReadError){
                    if(continentError===mapReadError){continentError='';syncMapStatus();}
                    mapReadError='';
                }
                if(!saved)return 0; // A completed lookup with no map is a known empty cache.
                if(panel.isConnected&&continentVersion===version&&(!continentIndex||saved.loadedAt>continentIndex.loadedAt)){
                    // A tab notification alone is insufficient. Verify the saved map is newer.
                    if(saved.loadedAt>mapWarningAt)mapWarning.remove();
                    if(pendingSave?.map&&saved.loadedAt>pendingSave.map.loadedAt){
                        pendingSave.map=null;
                        if(!pendingSave.primary)pendingSave=null;
                        updateActions();
                    }
                    tribeView.invalidate();
                    continentIndex=saved;continentPhase='ready';continentError='';page=0;updateSnapshotInfo();render();
                }
                return saved.loadedAt;
            }catch(error){
                if(panel.isConnected&&continentVersion===version){
                    mapReadError='Saved continents unavailable: '+error.message;
                    continentError=mapReadError;syncMapStatus();
                }
            }
        };
        const pendingSync=new Set();
        function syncTabs(){
            if(!panel.isConnected||isBusy()||restoring)return;
            // Older editions send an unscoped hint. Read only the displayed
            // mode, which can differ from the setting for the next refresh.
            const legacy=pendingSync.delete('cleanup');
            const villages=pendingSync.delete('cleanup:villages'),resources=pendingSync.delete('cleanup:resources');
            if(villages)unsavedBaselines.delete(true);
            if(resources)unsavedBaselines.delete(false);
            const affected=lastComplete&&(lastComplete.includeVillages?villages:resources);
            if(lastComplete&&(legacy||affected)){
                // A scoped cleanup has committed. Remove deleted comparisons now,
                // even if the reread fails or a mode change supersedes it. Older
                // unscoped messages need a read first to identify what changed.
                if(affected)invalidateHistory(lastComplete.saved?null:lastComplete.previous);
                restoreCached(false,true,affected?'scoped':'legacy');
            }else if(pendingSync.delete('scores'))restoreCached(false,true);
            if(pendingSync.delete('map'))initialMap=restoreMap();
        }
        const tabs=connectRecordsTabs(window,type=>{
            if(!panel.isConnected)return;
            if(type==='gate'){readWorldAvailability();return;}
            pendingSync.add(type==='full'||type==='quick'||type==='partial'?'scores':type);
            syncTabs();
        });
        function syncVillage(){
            if(!panel.isConnected)return false;
            if(!todayContextExpired&&!checkTodayContext())return true;
            syncProfiles();
            const tribeChanged=syncTribe();
            const moved=activeVillage().origin!==renderedOrigin;
            const sizeChanged=viewName!=='tribes'&&pointsFloor()!==renderedMinimum;
            if((sizeChanged&&minimumRequested)||(moved&&distanceEnabled.checked&&viewName!=='tribes')){
                page=0;render();return true;
            }
            if(tribeChanged){render();return true;}
            if(sizeChanged){updateSizeFilter();refreshPanelTooltips();}
            // Keep the active page and its controls when the order is unchanged.
            if(moved)updateContinents();
            return false;
        }
        function onNavigation(){
            if(!panel.isConnected)return;
            checkTodayContext();syncVillage();
        }
        function onFocus(){
            if(!panel.isConnected)return;
            if(rankingReadError&&!restoring)pendingSync.add('scores');
            if(mapReadError)pendingSync.add('map');
            readWorldAvailability();syncTabs();
            syncVillage();
        }
        window.addEventListener('popstate',onNavigation);
        window.addEventListener('hashchange',onNavigation);
        window.addEventListener('focus',onFocus);
        let disposed=false;
        const dispose=()=>{
            if(disposed)return;
            disposed=true;pendingSave=null;partialResult=null;unsavedPartials.clear();saveController?.abort();epoch++;todayEpoch++;
            playerDetails.close();playerTools.dispose();tribeView.invalidate();daily.dispose();columns.close();dates.hide();stop();
            if(worldTimer!==null)window.clearTimeout(worldTimer);
            worldTimer=null;cancelRadius();tabs.close();serverPause.close();refreshReport.close();tableFit.close();stopToday?.();
            window.removeEventListener('focus',onFocus);
            window.removeEventListener('popstate',onNavigation);
            window.removeEventListener('hashchange',onNavigation);
            lifetime?.disconnect();
        };
        // A game page can replace the content container without clicking Close.
        // Observe its ancestor chain, avoiding all mutations within the table.
        const lifetime=window.MutationObserver&&new window.MutationObserver(()=>{
            if(!panel.isConnected)dispose();
        });
        for(let node=panel.parentNode;node&&lifetime;node=node.parentNode)lifetime.observe(node,{childList:true});
        updateTribeFilter();updateToday();render();
        let initialMap=restoreMap();
        restoreCached(true);readWorldAvailability();
        editionControls.mounted();
    }
    // Source: src/shared/exports.js
    if (typeof module !== 'undefined' && module.exports) module.exports = {collectPlayerScores, tribePerformance, createFavorites, renderPlayerComparison, renderPlayerHistory, projectResources, comparePersonalDays, observePageToday, sortRankingRows, defaultSortDirection, parseScore, gameURL, parsePage, combine, aggregateTribes, compareSnapshots, loadRankings, createRankingCache, parsePersonalToday, loadPersonalToday, parsePlayerPoints, loadPlayerPoints, DEFEATED_PATHS, parseDefeated, loadDefeated, nearestVillageDistances, parseContinentVillages, loadContinents, createContinentCache, createWorldRefreshGate, mount};
    // Source: src/entries/development.js
    else mount(window,undefined,undefined,undefined,entryUpdate);
}());
