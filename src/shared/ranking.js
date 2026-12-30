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
