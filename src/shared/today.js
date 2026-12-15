    function formatDuration(milliseconds) {
        const seconds=Math.round(Math.max(0,milliseconds)/100)/10;
        const minutes=Math.floor(seconds/60);
        return minutes ? `${minutes}m ${(seconds-minutes*60).toFixed(1)}s` : `${seconds.toFixed(1)}s`;
    }
    function personalRankingSelect(document) {
        return [...document.querySelectorAll('select')].find(el=>el.querySelector('option[value="scavenge"], option[value="loot_res"], option[value="loot_vil"]'));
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
        return {read,save,sameContext};
    }
    // Historical notices can use the same label and bold-number layout.
    // Exclude known notices without restricting current scores to English.
    const personalBestLabel=/(?:\b(?:personal[\s-]+(?:best|record)|record\s+personnel|persoonlijk\s+record)\b|自己ベスト)/iu;
    function readPersonalToday(document,type,observe=false) {
        if(!TYPES.includes(type))throw new Error('Unsupported personal category.');
        if(document.querySelector('#bot_check, #bot_protection, .g-recaptcha, iframe[src*="captcha"], #login_form, input[type="password"], .error_box'))throw new Error('Today values unavailable: game returned a login, verification or error page.');
        const select=personalRankingSelect(document);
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
            const select=personalRankingSelect(document),type=select?.value;
            if(!TYPES.includes(type)||panel.contains(select))return null;
            let reading;
            try {reading=readPersonalToday(document,type,true);}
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
        const {url,fetch:fetchPage,parseHTML,signal,initialValues,clock=()=>performance.now(),wait=pause,delay:requestedDelay=300}=options;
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
                for(let attempt=0;;attempt++){
                let request,responsePromise,response,retry=null;
                const start=startGate.then(async()=>{
                    aborted(runSignal);
                    while(true){const remaining=Math.max(lastStartedAt===null?0:delay-(clock()-lastStartedAt),cooldownUntil-clock(),notBefore-clock());if(remaining<=0)break;await wait(remaining,runSignal);aborted(runSignal);}
                    aborted(runSignal);
                    request=rankingAttempt(runSignal,signal);
                    const next=gameURL(url,{screen:'ranking',mode:'in_a_day',type,offset:0});
                    markStart();
                    try{responsePromise=Promise.resolve(fetchPage(next,{credentials:'same-origin',redirect:'error',cache:'no-store',signal:request.signal},markStart));}catch(error){responsePromise=Promise.reject(error);}
                    responsePromise.catch(()=>{});
                });
                startGate=start;
                try{
                    await start;
                    response=await responsePromise;
                    if(!response.ok)throw responseFailure(response,'Today');
                    if(partialRankingResponse(response))throw new Error('Today values unavailable: partial ranking response.');
                    if(response.url){let origin;try{origin=new URL(response.url).origin;}catch{throw new Error('Unexpected today ranking redirect.');}if(origin!==new URL(url).origin)throw new Error('Unexpected today ranking redirect.');}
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
                aborted(runSignal);values.set(type,parsePersonalToday(parseHTML(html),type));
            }catch(error){stop(error);throw error;}
        });
        try{
            await Promise.allSettled(jobs);
            if(failure)throw failure;
            aborted(runSignal);return pairPersonalToday(values);
        }finally{signal?.removeEventListener('abort',cancel);}
    }
