    // Admission is shared by both editions and every world collection on this game origin.
    // A committed start survives failure, cancellation, reloads and other tabs.
    function createWorldRefreshGate(window, interval=EDITION.worldRefreshInterval, clock=()=>Date.now()) {
        const error=(message,code,nextAllowedAt)=>Object.assign(new Error(message),{code,nextAllowedAt});
        const unavailable=()=>error('World refresh storage is unavailable. Enable IndexedDB to collect world data; cached rankings and Refresh today remain available.','WORLD_REFRESH_STORAGE');
        const origin=new URL(window.location.href).origin;
        // v0.10.16 could mark a missing map as checked after a timeout or early close.
        // Recheck that migration once, keeping the shared start and any active wait intact.
        const marker=origin+'|legacy-checked:v2';
        const transact=(claim,signal,legacy,serverPause)=>new Promise((resolve,reject)=>{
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
                        if(settled||checkPause())return;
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
                        if(serverPause)written.onsuccess=checkPause;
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
        return {read,claim:({signal,serverPause}={})=>transact(true,signal,undefined,serverPause)};
    }
