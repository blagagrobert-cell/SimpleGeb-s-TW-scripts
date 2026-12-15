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
