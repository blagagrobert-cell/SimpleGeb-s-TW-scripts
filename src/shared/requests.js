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
    function partialRankingResponse(response) {
        return response.status===206 || response.headers?.get?.('content-range')!=null;
    }
    function requestsPaused(response) {
        return response.status===429 || response.headers?.get?.('Retry-After')!=null;
    }
    function responseFailure(response,label) {
        const error=new Error(`${label} request failed (${response.status}).`);
        error.httpStatus=response.status;
        if(requestsPaused(response)){
            error.code='RATE_LIMITED';
            error.message=`${label} request paused by server (HTTP ${response.status}).`;
        }
        if([429,502,503,504].includes(response.status))error.transientResponse=response;
        return error;
    }
