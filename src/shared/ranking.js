    async function loadRankings(options) {
        const {url, fetch: fetchPage, parseHTML, signal, onProgress = () => {}, onPreview, onFirstPage, includeVillages = true, concurrency = EDITION.maximumConcurrency, delay: requestedDelay = EDITION.minimumDelay, clock = () => performance.now(), wait = pause} = options;
        const delay=editionDelay(requestedDelay);
        if(!Number.isInteger(concurrency) || concurrency<1) throw new Error('Invalid ranking concurrency.');
        const controller=new AbortController(),runSignal=controller.signal;
        let failure=null;
        const stop=error=>{if(!failure) failure=error;controller.abort();};
        const cancel=()=>stop(new Error('Loading cancelled.'));
        if(signal) signal.addEventListener('abort',cancel,{once:true});
        if(signal?.aborted) cancel();
        let requests=0, overallPages=0, lastStartedAt=null, lastPreviewAt=null, lastPreviewPages=0,cooldownUntil=0;
        const markStart=()=>{lastStartedAt=clock();};
        const states=TYPES.filter(type=>includeVillages || type!=='loot_vil').map(type=>({type,cache:new Map(),pending:new Map(),total:null,probes:0,probePlayers:new Map(),pageSize:null,regular:false,shortPageRechecked:false,discoveryReason:null,previewRows:new Map(),done:false,pages:0}));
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
        const limit=Math.min(concurrency,EDITION.maximumConcurrency),startQueue=[],outstanding=new Set();let starting=false,activeRequests=0;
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
            await Promise.allSettled(Array.from({length:Math.min(limit,states.length)},()=>worker()));
            if(failure) throw failure;
        }
        // Every probe and collection request shares the same spacing, timeout and cancellation.
        function request(state,offset,{probe=false,lookahead=false,recheck=false}={}) {
            aborted(runSignal);
            if(!recheck && state.cache.has(offset)) return Promise.resolve(state.cache.get(offset));
            const previous=state.pending.get(offset);
            if(previous){if(!lookahead)previous.ticket.required=true;return previous.promise;}
            const ticket={required:!lookahead,recheck},promise=fetchRequest(state,offset,probe,ticket);
            state.pending.set(offset,{ticket,promise});outstanding.add(promise);
            const settled=()=>{state.pending.delete(offset);outstanding.delete(promise);};
            promise.then(settled,error=>{settled();stop(error);});
            return promise;
        }
        async function fetchRequest(state,offset,probe,ticket) {
            const next=pageURL(state.type,offset);
            let html;
            for(let attempt=0;;attempt++) {
            let request,responsePromise,response,slot=false,retry=null;
            try {
                await scheduleStart(ticket,()=>{
                    activeRequests++;slot=true;
                    request=rankingAttempt(runSignal,signal);
                    markStart();requests++;
                    try{responsePromise=Promise.resolve(fetchPage(next,{credentials:'same-origin',signal:request.signal,redirect:'error'},markStart));}catch(error){responsePromise=Promise.reject(error);}
                    responsePromise.catch(()=>{});
                });
                response=await responsePromise;
                if(!response.ok) throw responseFailure(response,'Ranking');
                if(partialRankingResponse(response)){
                    const error=new Error(`Incomplete ranking response [category=${state.type}; requested offset=${offset}].`);
                    error.code='PARTIAL_RANKING';error.httpStatus=response.status;
                    throw error;
                }
                if(response.url){let origin;try{origin=new URL(response.url).origin;}catch{throw new Error('Unexpected ranking redirect.');}if(origin!==new URL(url).origin)throw new Error('Unexpected ranking redirect.');}
                html=await response.text();
            } catch(error) {
                retry=(runSignal.aborted||ticket.recheck)?null:recoveryDelay(error,attempt,request?.timedOut);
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
                parsed=parsePage(document,next,state.type,probe,state.pageSize,probe?rows=>{
                    for(const row of rows)state.probePlayers.set(row.id,offset);
                }:undefined);
                if(document.contentType==='text/html'&&!closedRankingTables(html,!parsed.empty)){
                    const error=new Error('Incomplete ranking response [category='+state.type+'; requested offset='+offset+'].');
                    error.code='PARTIAL_RANKING';
                    throw error;
                }
            }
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
        async function recheckShortPage(state,offset,original,nextOffset) {
            // A short final page may still have a mechanical Next link. Consume its
            // successor from the normal queue and leave it cached for traversal.
            const successor=await request(state,nextOffset);
            if(successor.empty)return original;
            const incomplete=reason=>new Error('Incomplete source page [category='+state.type+
                '; offset='+offset+'; rows='+original.rows.length+'/'+state.pageSize+'; next offset='+nextOffset+']. '+reason);
            if(state.shortPageRechecked)throw incomplete('Another short page was already rechecked in this ranking');
            state.shortPageRechecked=true;
            // Spend at most one extra network attempt per category. Do not append
            // either version to the result until the whole page is accounted for.
            const fresh=await request(state,offset,{recheck:true});
            if(fresh.rows.length!==state.pageSize)throw incomplete('Recheck found '+fresh.rows.length+' of '+state.pageSize+' rows');
            if(fresh.next!==original.next)throw incomplete('The next page changed on recheck');
            const ids=new Set(fresh.rows.map(row=>row.id));
            if(original.rows.some(row=>!ids.delete(row.id)))throw incomplete('The recheck could not confirm the same players');
            return fresh;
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
                const parsed=await request(state,offset,{probe:true});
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
                    const verified=await request(state,parsed.actualOffset,{probe:true});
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
                let next=pageURL(state.type,0),pages=0,lastRank=null;
                while(next) {
                    aborted(runSignal);
                    if(visited.has(next)) throw new Error('Repeated or excessive ranking pages.');
                    visited.add(next);
                    const offset=Number(new URL(next).searchParams.get('offset'));
                    const required=request(state,offset);
                    // Bound lookahead by both a verified regular layout and the current count hint.
                    // Results are only consumed through the native chain below, in order.
                    if(state.regular && state.total !== null && limit>1) {
                        for(let ahead=1;ahead<limit;ahead++) {
                            const page=offset/state.pageSize+ahead;
                            if(page>=state.total || page>=MAX_PAGES_PER_CATEGORY)break;
                            request(state,page*state.pageSize,{lookahead:true});
                        }
                    }
                    let parsed=await required;
                    if(parsed.next) {
                        if(visited.size>=MAX_PAGES_PER_CATEGORY)throw new Error('Repeated or excessive ranking pages.');
                        // A newer native link can contradict an earlier empty count probe.
                        const nextOffset=Number(new URL(parsed.next).searchParams.get('offset'));
                        if(state.cache.get(nextOffset)?.empty)state.cache.delete(nextOffset);
                        if(parsed.rows.length<state.pageSize)parsed=await recheckShortPage(state,offset,parsed,nextOffset);
                    }
                    // A dense ranking can trail the row index after a tie, even on a page of distinct ranks.
                    const previousRank=rows.at(-1)?.sourceRank,firstRank=parsed.rows[0]?.sourceRank;
                    const followsTie=previousRank!=null && firstRank!=null && !players.has(parsed.rows[0].id) &&
                        (firstRank===previousRank || previousRank<rows.length && firstRank===previousRank+1);
                    if(parsed.ordinal && parsed.actualOffset!==offset && !followsTie)throw new Error(`Ranking returned a different page position [category=${state.type}; requested offset=${offset}; returned offset=${parsed.actualOffset}]; no complete ranking can be produced.`);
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
                    if(!parsed.next) {
                        // Later pages may finish after this apparent end. Check all evidence before declaring completion.
                        if(state.pending.size) await Promise.all([...state.pending.values()].map(entry=>entry.promise));
                        aborted(runSignal);
                        for(const [position,page] of state.cache) {
                            if(position>offset && page.rows.length) {
                                throw new Error(`Incomplete ranking [category=${state.type}; end offset=${offset}; later records at offset=${position}].`);
                            }
                        }
                        // Ties and ignored offsets can prevent positioning a probe. A clamp is
                        // harmless only when its players were found on the native chain.
                        for(const [id,position] of state.probePlayers){
                            if(!players.has(id))throw new Error(`Incomplete ranking [category=${state.type}; end offset=${offset}; missing records from probe offset=${position}].`);
                        }
                    }
                    // Empty boundary probes are not extra loaded record pages.
                    if(parsed.empty && pages>0) {state.total=pages;state.discoveryReason=null;state.done=true;emit(state,'load',pages,rows.length);emitPreview(true);break;}
                    if(!parsed.rows.length && parsed.next) throw new Error('Empty page with more ranking pages.');
                    next=parsed.next;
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
