    async function loadRankings(options) {
        const {url, fetch: fetchPage, parseHTML, signal, onProgress = () => {}, onPreview, onFirstPage, includeVillages = true, concurrency = EDITION.maximumConcurrency, delay: requestedDelay = EDITION.minimumDelay, clock = () => performance.now(), wait = pause} = options;
        const delay=editionDelay(requestedDelay),allowPartial=options.allowPartial===true;
        const incompleteRanking=message=>Object.assign(new Error(message),{code:'INCOMPLETE_RANKING'});
        if(!Number.isInteger(concurrency) || concurrency<1) throw new Error('Invalid ranking concurrency.');
        const controller=new AbortController(),runSignal=controller.signal;
        let failure=null;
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
                shortPageRechecked:false,previewRows:new Map(),done:false,pages:0};
        });
        const overallTotal=()=>states.every(state=>state.total !== null) ? states.reduce((sum,state)=>sum+state.total,0) : null;
        const emit=(state,players)=>onProgress({
            phase:'load',type:state.type,pages:state.pages,totalPages:state.total,overallPages,
            overallTotalPages:overallTotal(),players,requests,
            categoryProgress:states.map(item=>({type:item.type,pages:item.pages,total:item.total,done:item.done&&!item.gap}))
        });
        // Completing a traversal with a known gap never proves that an absent score is zero.
        function previewSnapshot(){
            const sources=TYPES.map(type=>states.find(state=>state.type===type));
            const complete=state=>Boolean(state?.done&&!state.gap);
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
        const limit=Math.min(concurrency,EDITION.maximumConcurrency),startQueue=[];let starting=false,activeRequests=0;
        function scheduleStart(ticket,start) {
            return new Promise((resolve,reject)=>{startQueue.push({ticket,start,resolve,reject});pump();});
        }
        function pump() {
            if(runSignal.aborted){for(const entry of startQueue.splice(0))entry.reject(failure || new Error('Loading cancelled.'));return;}
            if(starting || activeRequests>=limit || !startQueue.length) return;
            starting=true;
            const entry=startQueue.shift();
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
        // A worker waits for the current page before requesting its native
        // successor. Only transport retries and the bounded recheck repeat reads.
        async function request(state,offset,{recheck=false,original=null}={}) {
            aborted(runSignal);
            const ticket={recheck};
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
            if(offset===0){
                // An entire populated category disappearing has no adjacent
                // offset to trust. Use this category's one recheck at the start.
                if(parsed.empty&&state.previousCount>0){
                    if(state.shortPageRechecked)throw incompleteRanking('Incomplete ranking [category='+state.type+'; first page still empty on recheck].');
                    state.shortPageRechecked=true;
                    return request(state,0,{recheck:true});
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
                        throw incompleteRanking(shortPageMessage(state,0,original.rows.length,state.pageSize)+'First page could not be confirmed.');
                    }
                    if(appended)state.pageSize++;
                }else{
                    state.pageSize=parsed.next?Number(new URL(parsed.next).searchParams.get('offset')):parsed.followingOffset??parsed.rows.length;
                    // Without Next, the last rank can still prove a one-row gap.
                    // Verify the same IDs and positions before preview or Today.
                    if(!parsed.next&&parsed.rows.at(-1)?.sourceRank===parsed.rows.length+1)state.pageSize++;
                    const needsRecheck=parsed.empty?parsed.followingOffset!=null:
                        parsed.rows.length<state.pageSize||!parsed.next&&possibleMissingLast(state,parsed.rows);
                    if(needsRecheck){
                        if(state.shortPageRechecked)throw incompleteRanking('Incomplete ranking [category='+state.type+'; short first page on recheck].');
                        // Verify the replacement before delivering Today or a preview.
                        state.shortPageRechecked=true;
                        return request(state,0,{recheck:true,original:parsed});
                    }
                }
                if((!parsed.ordinal||parsed.actualOffset===0)&&typeof onFirstPage==='function'){
                    try{onFirstPage({type:state.type,document});}
                    catch(_){ /* Optional personal statistics cannot invalidate the ranking. */ }
                }
            }
            return parsed;
        }
        // A newcomer can mask a missing final player without a rank or count
        // gap. A prior personal best can only fit below the last score or tie it.
        // Use it as a hint for one read, never to fill in a missing result.
        function possibleMissingLast(state,rows,preceding){
            if(state.shortPageRechecked||!state.previous?.length||rows.some(row=>row.sourceRank===null))return false;
            // A linked final page can be empty when its sole player is missing.
            // In that case the preceding full page supplies the last known score.
            const last=rows.at(-1)??preceding;
            if(last?.sourceRank==null)return false;
            const lastScore=last.score,here=new Set(rows.map(row=>row.id));
            return state.previous.some(prior=>prior[state.field]>0&&prior[state.field]<=lastScore&&
                !state.players.has(prior.id)&&!here.has(prior.id));
        }
        function confirmedReplacement(original,fresh,requirePositions=false){
            const ranks=new Map(fresh.rows.map(row=>[row.id,row.sourceRank]));
            // Empty tables retain only the offset of a mechanical Next link.
            const following=page=>page.next?Number(new URL(page.next).searchParams.get('offset')):page.followingOffset??null;
            if(following(fresh)!==following(original)||ranks.size!==fresh.rows.length)return false;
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
            const incomplete=reason=>incompleteRanking(shortPageMessage(state,offset,0,original.followingOffset)+reason);
            if(state.shortPageRechecked)throw incomplete('Another short page was already rechecked in this ranking');
            if(state.pages+1>=MAX_PAGES_PER_CATEGORY)throw incomplete('Excessive ranking pages.');
            state.shortPageRechecked=true;
            const fresh=await request(state,offset,{recheck:true});
            const short=fresh.rows.length<state.pageSize;
            if(fresh.rows.length>state.pageSize||!confirmedReplacement(original,fresh)){
                throw incomplete('The recheck could not confirm the same navigation and page size');
            }
            if(short&&state.previousCount>original.followingOffset){
                throw incomplete('The recheck did not restore the full middle page');
            }
            if(!verifiedPositions(fresh.rows,offset,previous)){
                throw incomplete('The recheck could not confirm the positions and score order');
            }
            // A short replacement may be a genuine ending with a mechanical
            // Next link. Check that boundary once without appending later rows.
            return short?{...fresh,next:null,followingOffset:original.followingOffset}:fresh;
        }
        async function recheckEnd(state,offset,original){
            const incomplete=reason=>incompleteRanking('Incomplete final page [category='+state.type+'; offset='+offset+']. '+reason);
            if(state.shortPageRechecked)throw incomplete('Another short page was already rechecked in this ranking');
            state.shortPageRechecked=true;
            const fresh=await request(state,offset,{recheck:true});
            if(fresh.rows.length>state.pageSize||!confirmedReplacement(original,fresh,true)){
                throw incomplete('The recheck could not confirm the same players, positions and navigation');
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
        }
        async function recheckShortPage(state,offset,original,nextOffset,previous,suspectEnd) {
            // A short final page may still have a mechanical Next link. Consume its
            // successor once and keep it only for the next traversal step.
            const successor=state.successor=await request(state,nextOffset);
            if(successor.empty)return suspectEnd?recheckEnd(state,offset,original):original;
            const incomplete=reason=>incompleteRanking(shortPageMessage(state,offset,original.rows.length,nextOffset)+reason);
            if(state.shortPageRechecked)throw incomplete('Another short page was already rechecked in this ranking');
            state.shortPageRechecked=true;
            // Spend at most one extra network attempt per category. Do not append
            // either version to the result until the whole page is accounted for.
            const fresh=await request(state,offset,{recheck:true});
            if(fresh.next!==original.next)throw incomplete('The next page changed on recheck');
            if(fresh.rows.length===state.pageSize){
                // The successor predates this replacement. A new entrant can
                // displace a player onto it without duplicating any observed ID.
                if(!confirmedReplacement(original,fresh,true))throw incomplete('The recheck could not confirm the same players and positions');
                return fresh;
            }
            const following=successor.rows[0];
            if(previous?.sourceRank!==offset||following.sourceRank!==nextOffset+1)throw incomplete('Neighbouring positions could not be verified');
            const sameRecord=(a,b)=>a.id===b.id&&a.sourceRank===b.sourceRank&&a.score===b.score&&a.date===b.date&&
                a.name===b.name&&a.tribe?.id===b.tribe?.id&&a.tribe?.name===b.tribe?.name;
            // A second observation of the same hole can only produce an explicitly incomplete preview.
            if(allowPartial&&original.rows.length===state.pageSize-1&&fresh.rows.length===original.rows.length&&
                original.rows.every((row,i)=>sameRecord(row,fresh.rows[i]))){
                const ordered=[previous,...original.rows,following];
                if(ordered.some((row,i)=>i>0&&row.score>ordered[i-1].score))throw incomplete('Scores changed order');
                const ordinal=original.rows.every((row,i)=>row.sourceRank===offset+i+1||row.sourceRank===offset+i+2)&&
                    ordered.every((row,i)=>i===0||row.sourceRank>ordered[i-1].sourceRank);
                const missing=ordered.findIndex((row,i)=>row.sourceRank!==offset+i);
                state.gap={type:state.type,offset,missing:1,rank:ordinal?offset+missing:null};
                return original;
            }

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
                let next=pageURL(state.type,0),lastRank=null;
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
                    const suspectEnd=offset>0&&!state.gap&&!emptySuccessor&&parsed.rows.length<state.pageSize&&
                        (linkedEmpty&&!state.shortPageRechecked||offset+parsed.rows.length<previousCount||
                         parsed.rows.some((row,i)=>row.sourceRank!==null&&row.sourceRank>offset+i+1)||
                         possibleMissingLast(state,parsed.rows,rows.at(-1)));
                    let boundaryChecked=false;
                    if(parsed.next){
                        if(state.pages+1>=MAX_PAGES_PER_CATEGORY)throw new Error('Excessive ranking pages.');
                        const nextOffset=Number(new URL(parsed.next).searchParams.get('offset'));
                        if(parsed.rows.length<state.pageSize)parsed=await recheckShortPage(state,offset,parsed,nextOffset,rows.at(-1),suspectEnd);
                    }else if(suspectEnd&&linkedEmpty){
                        parsed=await recheckLinkedEmpty(state,offset,parsed,rows.at(-1));
                    }else if(suspectEnd){
                        // For a possible end, check the boundary before rereading.
                        if(parsed.followingOffset!=null||previousCount>offset+state.pageSize){
                            await checkBoundary(state,offset,parsed,players);
                            boundaryChecked=true;
                        }
                        parsed=await recheckEnd(state,offset,parsed);
                    }
                    // A dense ranking can trail the row index after a tie, even on a page of distinct ranks.
                    const previousRank=rows.at(-1)?.sourceRank,firstRank=parsed.rows[0]?.sourceRank;
                    const followsTie=previousRank!=null && firstRank!=null && !players.has(parsed.rows[0].id) &&
                        (firstRank===previousRank || previousRank<rows.length && firstRank===previousRank+1);
                    if(parsed.ordinal && parsed.actualOffset!==offset && !followsTie && state.gap?.offset!==offset)throw incompleteRanking(`Ranking returned a different page position [category=${state.type}; requested offset=${offset}; returned offset=${parsed.actualOffset}]; no complete ranking can be produced.`);
                    for(const row of parsed.rows) {
                        if(players.has(row.id)) throw incompleteRanking('Repeated player across ranking pages; reload once the rankings settle.');
                        // Only the identified gap allows one missing row, never a second jump.
                        if(row.sourceRank!==null) {
                            const position=rows.length+1+(state.gap&&rows.length+1>=(state.gap.rank??state.gap.offset+1)?1:0);
                            if(row.sourceRank<1 || row.sourceRank>position || lastRank!==null && row.sourceRank<lastRank) {
                                throw incompleteRanking(`Ranking position gap [category=${state.type}; offset=${offset}; row=${position}; rank=${row.sourceRank}].`);
                            }
                            lastRank=row.sourceRank;
                        }
                        players.add(row.id);rows.push(row);
                        if(allowPartial||typeof onPreview === 'function')state.previewRows.set(row.id,row);
                    }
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
            const affected=states.filter(state=>state.gap);
            // A gap in one category can coincide with a player shifting off a
            // page in another. Record only the affected IDs, never old scores.
            for(const state of states){
                if(state.gap)continue;
                for(const prior of state.previous||[]){
                    if(!(prior[state.field]>0)||state.players.has(prior.id))continue;
                    if(!states.some(other=>other.players.has(prior.id)))continue;
                    if(!affected.length)throw incompleteRanking('A previously listed '+CATEGORY_NAMES[state.type]+' record is missing for a player still in the rankings.');
                    (state.missingPlayers??=new Set()).add(prior.id);
                }
            }
            if(affected.length){
                const message=affected.map(state=>shortPageMessage(state,state.gap.offset,state.pageSize-1,state.gap.offset+state.pageSize)).join('');
                const error=incompleteRanking(message+'One record is missing in each affected category. Totals may be incomplete.');
                error.partial={...previewSnapshot(),gaps:affected.map(state=>state.gap)};
                throw error;
            }
            return combine(...TYPES.map(type=>lists.get(type) || []));
        } catch(error) {
            stop(error);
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
