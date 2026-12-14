    // Admission is shared by both editions and every world collection on this game origin.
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
