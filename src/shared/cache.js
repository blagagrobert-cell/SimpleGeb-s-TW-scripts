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
        // Keep the original full/previous snapshot intact. Only the small timeline is
        // rewritten on every refresh. Each retained observation has its own IndexedDB key.
        const hour=3600000,day=24*hour;
        function checkedIndex(index,key) {
            if(index?.schema!==schema || index.key!==key || !Array.isArray(index.entries) || index.entries.length>200)return null;
            const entries=[];
            for(const item of index.entries){
                if(!item || !validTime(item.loadedAt) || !validTime(item.fullLoadedAt) || item.fullLoadedAt>item.loadedAt ||
                    !Number.isInteger(item.count) || item.count<0 || item.count>500000 || typeof item.stats!=='boolean' ||
                    entries.length && entries.at(-1).loadedAt<=item.loadedAt)return null;
                const {loadedAt,fullLoadedAt,count,stats}=item;
                entries.push({loadedAt,fullLoadedAt,count,stats});
            }
            return entries;
        }
        function access(base,includeVillages,mode,signal,operation) {
            if(typeof includeVillages!=='boolean')throw new Error('Invalid ranking cache mode.');
            const world=worldFor(base),key=includeVillages?world:world+'|resources';
            return transaction(mode,(store,done,fail)=>{
                const get=(id,receive)=>{
                    const request=store.get(id);
                    request.onsuccess=()=>{try{receive(request.result);}catch(error){fail(error);}};
                };
                get(key,snapshot=>get(key+'|history',index=>{
                    const entries=checkedIndex(index,key);
                    operation({store,done,get,key,world,snapshot,entries:entries||[],corrupt:index!==undefined&&!entries});
                }));
            },signal);
        }
        function observation(rows,loadedAt,fullLoadedAt) {
            const full=loadedAt===fullLoadedAt,ids=new Set();
            let stats=false;
            if(!Array.isArray(rows) || rows.length>500000)throw new Error('Invalid history roster.');
            // Tuple order is ID, points, ODA, ODD, ODS, OD total and, for full reads,
            // scavenged, plundered, villages, tribe ID. No names, URLs or game context.
            const data=Array.from(rows,row=>{
                if(!row || !validId(row.id) || ids.has(row.id) || row.pending && Object.values(row.pending).some(Boolean))throw new Error('Invalid or duplicate history player.');
                ids.add(row.id);
                const values=[row.id];
                for(const field of PLAYER_SNAPSHOT_SCORES){
                    const value=row[field];
                    if(value!==null && !validSnapshotScore(value))throw new Error('Invalid or incomplete history scores.');
                    if(value!==null)stats=true;
                    values.push(value);
                }
                if(full)values.push(row.scavenge,row.loot,row.villages,row.tribe?.id??null);
                return values;
            });
            return {meta:{loadedAt,fullLoadedAt,count:data.length,stats},data};
        }
        function unpack(blob,key,item) {
            const {loadedAt,fullLoadedAt,count}=item,full=loadedAt===fullLoadedAt;
            if(blob?.schema!==schema || blob.key!==key || blob.loadedAt!==loadedAt || blob.fullLoadedAt!==fullLoadedAt ||
                !Array.isArray(blob.data) || blob.data.length!==count)return null;
            const ids=new Set(),records=[],stats=[];
            let observed=false;
            for(const values of blob.data){
                if(!Array.isArray(values) || values.length!==(full?10:6))return null;
                const id=values[0];
                if(!validId(id) || ids.has(id))return null;
                ids.add(id);
                const scores={id};
                for(const [i,field] of PLAYER_SNAPSHOT_SCORES.entries()){
                    const value=values[i+1];
                    if(value!==null && !validSnapshotScore(value))return null;
                    if(value!==null)observed=true;
                    scores[field]=value;
                }
                stats.push(scores);
                if(full){
                    const scavenge=values[6],loot=values[7],villages=values[8],tribe=values[9];
                    if(![scavenge,loot,villages].every(validSnapshotScore) || tribe!==null&&!validId(tribe))return null;
                    const total=scavenge+loot;
                    if(!validSnapshotScore(total))return null;
                    const prior=records.at(-1);
                    if(prior && prior.total<total)return null;
                    const rank=prior?.total===total?prior.rank:records.length+1;
                    records.push({id,scavenge,loot,villages,total,rank,tribe:tribe?{id:tribe}:null});
                }
            }
            return item.stats===observed?{records,stats,ids}:null;
        }
        function retain(entries,fullLoadedAt,statsLoadedAt) {
            const keep=new Set([fullLoadedAt,statsLoadedAt]);
            // Anchor the two timelines separately. Quick scores cannot age out records.
            for(const full of [true,false]){
                const buckets=new Set(),latest=full?fullLoadedAt:statsLoadedAt;
                const source=entries.filter(entry=>full?entry.fullLoadedAt===entry.loadedAt:entry.stats);
                for(const [i,entry] of source.entries()){
                    const age=latest-entry.loadedAt;
                    if(age<0 || age>31*day)continue;
                    const size=age<=day?hour:age<=7*day?12*hour:day;
                    const bucket=size+'|'+Math.floor(entry.loadedAt/size);
                    // Preserve the first sample after a long gap, too. A later sample in
                    // the same bucket could otherwise leave a target with no prior value.
                    if(!buckets.has(bucket) || !source[i+1] || entry.loadedAt-source[i+1].loadedAt>day)keep.add(entry.loadedAt);
                    buckets.add(bucket);
                }
            }
            return keep;
        }
        function saveObservation({store,key,entries},next,legacy) {
            const additions=new Map([[next.meta.loadedAt,next]]);
            for(const old of legacy){
                if(old && !additions.has(old.loadedAt) && !entries.some(entry=>entry.loadedAt===old.loadedAt)){
                    additions.set(old.loadedAt,observation(old.rows,old.loadedAt,old.loadedAt));
                }
            }
            const combined=entries.filter(item=>!additions.has(item.loadedAt));
            for(const {meta} of additions.values())combined.push(meta);
            combined.sort((a,b)=>b.loadedAt-a.loadedAt);
            const keep=retain(combined,next.meta.fullLoadedAt,next.meta.loadedAt);
            for(const item of entries)if(!keep.has(item.loadedAt))store.delete([key,item.loadedAt]);
            for(const [time,{meta,data}] of additions){
                if(keep.has(time))store.put({schema,key,loadedAt:time,fullLoadedAt:meta.fullLoadedAt,data},[key,time]);
            }
            store.put({schema,key,entries:combined.filter(item=>keep.has(item.loadedAt))},key+'|history');
        }
        return {
            // Older development builds could save rankings without a shared start
            // marker. Only consult both modes on first use of the hourly gate.
            async lastFullCollection(base) {
                const world=worldFor(base);
                return transaction('readonly',(store,done)=>{
                    const full=store.get(world),resources=store.get(world+'|resources');
                    resources.onsuccess=()=>{
                        const time=value=>value?.world===world&&value.complete===true&&validTime(value.loadedAt)?value.loadedAt:0;
                        done(Math.max(time(full.result),time(resources.result)));
                    };
                });
            },
            async read(base,{includeVillages=true}={}) {
                return access(base,includeVillages,'readonly',undefined,({snapshot,world,key,entries,get,done})=>{
                    const current=normalizedSnapshot(snapshot,base,world,includeVillages);
                    if(!current)return done(null);
                    const previous=normalizedSnapshot(snapshot.previous,base,world,includeVillages);
                    if(previous)current.previous=previous;
                    const latest=entries[0];
                    if(!latest || latest.fullLoadedAt!==current.loadedAt || latest.loadedAt<=current.loadedAt)return done(current);
                    get([key,latest.loadedAt],blob=>{
                        const quick=unpack(blob,key,latest);
                        if(quick && quick.ids.size===current.rows.length && current.rows.every(row=>quick.ids.has(row.id))){
                            current.quick={loadedAt:latest.loadedAt,rows:quick.stats};
                        }
                        done(current);
                    });
                });
            },
            async write(base,rows,loadedAt,options) {
                aborted(options?.signal);
                if(options?.complete!==true) throw new Error('Only a complete ranking snapshot can be cached.');
                if(!validTime(loadedAt)) throw new Error('Invalid ranking cache load time.');
                const includeVillages=options.includeVillages===undefined ? true : options.includeVillages;
                const records=publicRecords(normalizeRows(rows,base));
                const next=observation(records,loadedAt,loadedAt);
                return access(base,includeVillages,'readwrite',options.signal,context=>{
                    const {world,key,store,snapshot,entries,done}=context;
                    const previous=normalizedSnapshot(snapshot,base,world,includeVillages);
                    const saved={schema,world,complete:true,loadedAt,includeVillages,rows:records};
                    if(previous)saved.previous={schema,world,complete:true,loadedAt:previous.loadedAt,includeVillages,rows:publicRecords(previous.rows)};
                    const legacy=entries.length?[]:[previous,normalizedSnapshot(snapshot?.previous,base,world,includeVillages)];
                    saveObservation(context,next,legacy);
                    store.put(saved,key);
                    done({previous});
                });
            },
            async writeQuick(base,rows,loadedAt,{includeVillages=true,fullLoadedAt,signal}={}) {
                aborted(signal);
                if(!validTime(fullLoadedAt) || !validTime(loadedAt) || loadedAt<=fullLoadedAt)throw new Error('Invalid or stale quick update time.');
                const next=observation(rows,loadedAt,fullLoadedAt);
                return access(base,includeVillages,'readwrite',signal,context=>{
                    const {snapshot,world,entries,corrupt}=context;
                    const current=normalizedSnapshot(snapshot,base,world,includeVillages);
                    if(corrupt || !current || current.loadedAt!==fullLoadedAt || entries[0]?.loadedAt>=loadedAt)throw new Error('Stale or invalid ranking cache. Reload before updating scores.');
                    const ids=new Set(next.data.map(values=>values[0]));
                    if(!ids.size || ids.size!==current.rows.length || current.rows.some(row=>!ids.has(row.id)))throw new Error('Quick update must match the complete ranking roster.');
                    const legacy=entries.length?[]:[current,normalizedSnapshot(snapshot.previous,base,world,includeVillages)];
                    saveObservation(context,next,legacy);
                });
            },
            async readHistory(base,{includeVillages=true,days,fullLoadedAt,statsLoadedAt=fullLoadedAt}={}) {
                if(![1,7,30].includes(days) || !validTime(fullLoadedAt) || !validTime(statsLoadedAt))throw new Error('Invalid history comparison period.');
                return access(base,includeVillages,'readonly',undefined,({snapshot,world,key,entries,get,done})=>{
                    const result={records:null,stats:null};
                    const eligible=(time,source)=>time<=source-days*day && time>=source-(days+1)*day;
                    // Legacy current/previous snapshots remain eligible even before the first new write.
                    const legacy=new Map();
                    for(const raw of [snapshot,snapshot?.previous]){
                        if(!validTime(raw?.loadedAt) || !eligible(raw.loadedAt,fullLoadedAt)&&!eligible(raw.loadedAt,statsLoadedAt))continue;
                        const old=normalizedSnapshot(raw,base,world,includeVillages);
                        if(!old)continue;
                        const item=observation(old.rows,old.loadedAt,old.loadedAt);
                        legacy.set(old.loadedAt,item);
                    }
                    const choices=[...entries.filter(entry=>!legacy.has(entry.loadedAt)),...[...legacy.values()].map(item=>item.meta)];
                    choices.sort((a,b)=>b.loadedAt-a.loadedAt);
                    // Read just the nearest applicable blobs. A damaged sample is never treated as zero.
                    let cursor=0;
                    function advance(){
                        while(cursor<choices.length){
                            const item=choices[cursor++],{loadedAt}=item;
                            const records=!result.records && item.fullLoadedAt===loadedAt && eligible(loadedAt,fullLoadedAt);
                            const stats=!result.stats && item.stats && eligible(loadedAt,statsLoadedAt);
                            if(!records && !stats)continue;
                            const consume=blob=>{
                                const decoded=unpack(blob,key,item);
                                if(decoded && records)result.records={rows:decoded.records,loadedAt};
                                if(decoded && stats)result.stats={rows:decoded.stats,loadedAt};
                                advance();
                            };
                            const old=legacy.get(loadedAt);
                            if(old)consume({schema,key,loadedAt,fullLoadedAt:loadedAt,data:old.data});
                            else get([key,loadedAt],consume);
                            return;
                        }
                        done(result);
                    }
                    advance();
                });
            }
        };
    }
