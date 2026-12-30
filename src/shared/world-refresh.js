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
