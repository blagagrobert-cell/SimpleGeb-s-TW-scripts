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
