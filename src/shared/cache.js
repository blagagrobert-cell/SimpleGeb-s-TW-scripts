    function createRankingCache(window) {
        const databaseName='sg-combined-ranking-cache',storeName='snapshots',schema=1;
        const cosmetic=/^(?:cosmetic-name|cosmetic-name-animated|cosmetic-name-(?:pink|green|turquoise|blue|red|purple|brown))$/;
        const worldFor=base=>{
            const url=new URL(base);
            if(!['https:','http:'].includes(url.protocol)) throw new Error('Invalid ranking cache world.');
            return url.origin;
        };
        const validText=(value,maximum)=>typeof value==='string' && value.trim().length>0 && value.length<=maximum;
        const validId=value=>typeof value==='string' && /^[1-9]\d{0,29}$/.test(value);
        // Legacy snapshots and unavailable exports may lack individual scores. Zero is a valid observation.
        function playerScores(row) {
            const scores={};
            for(const key of PLAYER_SNAPSHOT_SCORES) {
                const value=row[key];
                scores[key]=validSnapshotScore(value) ? value : null;
            }
            return scores;
        }
        function normalizeRows(rows,base) {
            if(!Array.isArray(rows) || rows.length>500000) throw new Error('Invalid ranking cache rows.');
            const ids=new Set();
            const result=Array.from(rows,row=>{
                if(!row || !validId(row.id) || !validText(row.name,256) || ids.has(row.id)) throw new Error('Invalid or duplicate ranking cache player.');
                ids.add(row.id);
                if(row.pending && Object.values(row.pending).some(Boolean)) throw new Error('Incomplete preview cannot be cached.');
                for(const key of ['scavenge','loot','villages']) if(!Number.isSafeInteger(row[key]) || row[key]<0) throw new Error('Invalid ranking cache value.');
                const total=row.scavenge+row.loot;
                if(!Number.isSafeInteger(total) || row.total!==total) throw new Error('Invalid ranking cache total.');
                for(const key of ['scavengeDate','lootDate','villagesDate']) if(!validText(row[key],128)) throw new Error('Invalid ranking cache record date.');
                if(row.classes !== undefined && (!Array.isArray(row.classes) || row.classes.length>16 || row.classes.some(name=>typeof name!=='string'))) throw new Error('Invalid ranking cache classes.');
                const classes=[...new Set((row.classes||[]).filter(name=>cosmetic.test(name)))];
                let tribe=null;
                if(row.tribe != null) {
                    if(!validId(row.tribe.id) || !validText(row.tribe.name,256)) throw new Error('Invalid ranking cache tribe.');
                    tribe={id:row.tribe.id,name:row.tribe.name,href:gameURL(base,{screen:'info_ally',id:row.tribe.id})};
                }
                return {id:row.id,name:row.name,...playerScores(row),classes,tribe,href:gameURL(base,{screen:'info_player',id:row.id}),scavenge:row.scavenge,loot:row.loot,villages:row.villages,total,scavengeDate:row.scavengeDate,lootDate:row.lootDate,villagesDate:row.villagesDate};
            }).sort((a,b)=>b.total-a.total || numericIDs.compare(a.id,b.id));
            result.forEach((row,index)=>{row.rank=index && row.total===result[index-1].total ? result[index-1].rank : index+1;});
            return result;
        }
        const validTime=value=>Number.isSafeInteger(value) && value>0 && !Number.isNaN(new Date(value).getTime());
        const publicRecords=rows=>rows.map(row=>({id:row.id,name:row.name,...playerScores(row),classes:row.classes,tribe:row.tribe ? {id:row.tribe.id,name:row.tribe.name} : null,scavenge:row.scavenge,loot:row.loot,villages:row.villages,total:row.total,scavengeDate:row.scavengeDate,lootDate:row.lootDate,villagesDate:row.villagesDate}));
        function normalizedSnapshot(snapshot,base,world,includeVillages) {
            if(!snapshot || snapshot.schema!==schema || snapshot.complete!==true || snapshot.world!==world || !validTime(snapshot.loadedAt))return undefined;
            if((snapshot.includeVillages===undefined?true:snapshot.includeVillages)!==includeVillages)return undefined;
            try{return {rows:normalizeRows(snapshot.rows,base),loadedAt:snapshot.loadedAt,includeVillages};}catch{return undefined;}
        }
        function openDatabase(signal) {
            return new Promise((resolve,reject)=>{
                let settled=false,timer=null,opened=null;
                const cancel=()=>finish(new Error('Ranking cache operation cancelled.'));
                const finish=(error,db)=>{
                    if(settled) {db?.close();return;}
                    settled=true;
                    if(timer !== null) window.clearTimeout(timer);
                    signal?.removeEventListener('abort',cancel);
                    if(error) {opened?.close();reject(error);} else resolve(db);
                };
                try {
                    aborted(signal);
                    signal?.addEventListener('abort',cancel,{once:true});
                    const factory=window.indexedDB;
                    if(!factory) throw new Error('Ranking cache storage is unavailable.');
                    const request=factory.open(databaseName,1);
                    timer=window.setTimeout(()=>finish(new Error('Ranking cache storage did not open in time.')),3000);
                    request.onblocked=()=>finish(new Error('Ranking cache storage is blocked by another page.'));
                    request.onerror=()=>finish(request.error || new Error('Ranking cache storage could not open.'));
                    request.onupgradeneeded=()=>{
                        if(settled) {request.transaction?.abort();return;}
                        opened=request.result;
                        try {if(!opened.objectStoreNames.contains(storeName)) opened.createObjectStore(storeName);}
                        catch(error) {request.transaction?.abort();finish(error);}
                    };
                    request.onsuccess=()=>{
                        opened=request.result;opened.onversionchange=()=>opened.close();finish(null,opened);
                    };
                } catch(error) {finish(error);}
            });
        }
        async function transaction(mode,operation,signal) {
            const db=await openDatabase(signal);
            return new Promise((resolve,reject)=>{
                let tx,value,failure=null;
                const cancel=()=>{failure=new Error('Ranking cache operation cancelled.');try{tx.abort();}catch(_){/* A committed transaction cannot be rolled back. */}};
                const cleanup=()=>{signal?.removeEventListener('abort',cancel);db.close();};
                try {
                    aborted(signal);
                    tx=db.transaction(storeName,mode);
                    tx.oncomplete=()=>{cleanup();resolve(value);};
                    tx.onerror=()=>{failure=tx.error || failure;};
                    tx.onabort=()=>{cleanup();reject(failure || tx.error || new Error('Ranking cache transaction aborted.'));};
                    signal?.addEventListener('abort',cancel,{once:true});
                    const request=operation(tx.objectStore(storeName),result=>{value=result;},error=>{failure=error;tx.abort();});
                    if(request){request.onsuccess=()=>{value=request.result;};request.onerror=()=>{failure=request.error;};}
                } catch(error) {
                    if(tx) {failure=error;try{tx.abort();}catch(_){cleanup();reject(error);}}
                    else {cleanup();reject(error);}
                }
            });
        }
        return {
            async read(base,{includeVillages=true}={}) {
                if(typeof includeVillages!=='boolean') throw new Error('Invalid ranking cache mode.');
                const world=worldFor(base),key=includeVillages ? world : world+'|resources';
                const snapshot=await transaction('readonly',store=>store.get(key));
                const current=normalizedSnapshot(snapshot,base,world,includeVillages);
                if(!current)return null;
                const previous=normalizedSnapshot(snapshot.previous,base,world,includeVillages);
                return previous?{...current,previous}:current;
            },
            async write(base,rows,loadedAt,options) {
                aborted(options?.signal);
                if(options?.complete!==true) throw new Error('Only a complete ranking snapshot can be cached.');
                if(!validTime(loadedAt)) throw new Error('Invalid ranking cache load time.');
                const includeVillages=options.includeVillages===undefined ? true : options.includeVillages;
                if(typeof includeVillages!=='boolean') throw new Error('Invalid ranking cache mode.');
                const world=worldFor(base),key=includeVillages ? world : world+'|resources',normalized=normalizeRows(rows,base);
                const records=publicRecords(normalized);
                return transaction('readwrite',(store,setResult,fail)=>{
                    const read=store.get(key);
                    read.onsuccess=()=>{
                        try{
                            const previous=normalizedSnapshot(read.result,base,world,includeVillages);
                            const storedPrevious=previous?{schema,world,complete:true,loadedAt:previous.loadedAt,includeVillages,rows:publicRecords(previous.rows)}:undefined;
                            const snapshot={schema,world,complete:true,loadedAt,includeVillages,rows:records};
                            if(storedPrevious)snapshot.previous=storedPrevious;
                            const write=store.put(snapshot,key);
                            write.onsuccess=()=>setResult({previous});
                        }catch(error){fail(error);}
                    };
                },options.signal);
            }
        };
    }
