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
        function partialPending(row,{includeVillages,completedSources}) {
            const {scavenge,loot,villages,total}=row.pending||{};
            if(![scavenge,loot,villages,total].every(value=>typeof value==='boolean') ||
                scavenge&&loot || total!==(scavenge||loot) || !includeVillages&&(!villages||row.villages!==0) ||
                TYPES.some(type=>completedSources[type]&&row.pending[RECORD_FIELDS[type]])){
                throw new Error('Invalid partial ranking flags.');
            }
            return {scavenge,loot,villages,total};
        }
        function normalizeRows(rows,base,partial) {
            if(!Array.isArray(rows) || rows.length>500000) throw new Error('Invalid ranking cache rows.');
            const ids=new Set();
            const result=Array.from(rows,row=>{
                if(!row || !validId(row.id) || !validText(row.name,256) || ids.has(row.id)) throw new Error('Invalid or duplicate ranking cache player.');
                ids.add(row.id);
                if(!partial && row.pending && Object.values(row.pending).some(Boolean)) throw new Error('Incomplete preview cannot be cached.');
                const pending=partial?partialPending(row,partial):null;
                for(const key of ['scavenge','loot','villages']){
                    const missing=pending?.[key]&&(key!=='villages'||partial.includeVillages);
                    if(missing?row[key]!==null:!validSnapshotScore(row[key]))throw new Error('Invalid ranking cache value.');
                }
                const total=(row.scavenge??0)+(row.loot??0);
                if(!Number.isSafeInteger(total) || row.total!==total) throw new Error('Invalid ranking cache total.');
                for(const key of ['scavengeDate','lootDate','villagesDate']) if(!validText(row[key],128)) throw new Error('Invalid ranking cache record date.');
                if(row.classes !== undefined && (!Array.isArray(row.classes) || row.classes.length>16 || row.classes.some(name=>typeof name!=='string'))) throw new Error('Invalid ranking cache classes.');
                const classes=[...new Set((row.classes||[]).filter(name=>cosmetic.test(name)))];
                let tribe=null;
                if(row.tribe != null) {
                    if(!validId(row.tribe.id) || !validText(row.tribe.name,256)) throw new Error('Invalid ranking cache tribe.');
                    tribe={id:row.tribe.id,name:row.tribe.name,href:base?gameURL(base,{screen:'info_ally',id:row.tribe.id}):undefined};
                }
                return {id:row.id,name:row.name,...(partial?{pending}:playerScores(row)),classes,tribe,href:base?gameURL(base,{screen:'info_player',id:row.id}):undefined,scavenge:row.scavenge,loot:row.loot,villages:row.villages,total,scavengeDate:row.scavengeDate,lootDate:row.lootDate,villagesDate:row.villagesDate};
            }).sort((a,b)=>b.total-a.total || numericIDs.compare(a.id,b.id));
            result.forEach((row,index)=>{row.rank=index && row.total===result[index-1].total ? result[index-1].rank : index+1;});
            return result;
        }
        const validTime=value=>Number.isSafeInteger(value) && value>0 && !Number.isNaN(new Date(value).getTime());
        const publicRecords=rows=>rows.map(row=>({id:row.id,name:row.name,...(row.pending?{pending:row.pending}:playerScores(row)),classes:row.classes,tribe:row.tribe ? {id:row.tribe.id,name:row.tribe.name} : null,scavenge:row.scavenge,loot:row.loot,villages:row.villages,total:row.total,scavengeDate:row.scavengeDate,lootDate:row.lootDate,villagesDate:row.villagesDate}));
        function normalizedSnapshot(snapshot,base,world,includeVillages) {
            if(!snapshot || snapshot.schema!==schema || snapshot.complete!==true || snapshot.world!==world || !validTime(snapshot.loadedAt))return undefined;
            if((snapshot.includeVillages===undefined?true:snapshot.includeVillages)!==includeVillages)return undefined;
            try{return {rows:normalizeRows(snapshot.rows,base),loadedAt:snapshot.loadedAt,includeVillages};}catch{return undefined;}
        }
        // A partial has no export overlay or history. Only its known record
        // values contribute to totals. Missing records must stay unknown.
        function normalizePartial(value,base,world){
            const {loadedAt,includeVillages,loadedPages,totalPages}=value;
            const maxPages=(includeVillages?3:2)*MAX_PAGES_PER_CATEGORY;
            if(value.complete!==false||typeof includeVillages!=='boolean'||!validTime(loadedAt)||
                value.world!==undefined&&value.world!==world||!value.rows?.length||
                !Number.isInteger(loadedPages)||loadedPages<1||loadedPages>maxPages||
                totalPages!==null&&(!Number.isInteger(totalPages)||totalPages<loadedPages||totalPages>maxPages)||
                !Array.isArray(value.gaps)||!value.gaps.length||value.gaps.length>maxPages||
                TYPES.some(type=>typeof value.completedSources?.[type]!=='boolean')||
                !includeVillages&&value.completedSources.loot_vil)throw new Error('Invalid partial ranking.');
            const completedSources=Object.fromEntries(TYPES.map(type=>[type,value.completedSources[type]]));
            const gaps=Array.from(value.gaps,({type,offset,missing,rank,reason,skipped,detail})=>{
                const coverage=reason==='coverage';
                const validPosition=coverage?offset===null&&missing===null&&rank===null&&skipped===undefined:
                    Number.isSafeInteger(offset)&&offset>=0;
                if(!TYPES.includes(type)||completedSources[type]||!includeVillages&&type==='loot_vil'||
                    !validPosition||missing!==1&&missing!==null||
                    rank!==null&&(!Number.isSafeInteger(rank)||rank<=offset||missing!==1)||
                    reason!==undefined&&!coverage&&!['incomplete','movement','budget'].includes(reason)||
                    skipped!==undefined&&skipped!==true||detail!==undefined&&!validText(detail,256)){
                    throw new Error('Invalid partial ranking gap.');
                }
                const gap={type,offset,missing,rank};
                if(reason)gap.reason=reason;
                if(skipped)gap.skipped=true;
                if(detail)gap.detail=detail;
                return gap;
            });
            const rows=normalizeRows(value.rows,base,{includeVillages,completedSources});
            return {world,complete:false,includeVillages,loadedAt,loadedPages,totalPages,completedSources,gaps,rows:base?rows:publicRecords(rows)};
        }
        function storedPartial(value,base,world,includeVillages){
            if(value?.schema!==schema||value.world!==world||value.includeVillages!==includeVillages)return null;
            try{return normalizePartial(value,base,world);}catch{return null;}
        }
        // Cleanup is optional. Suppress only errors for the partial key, so
        // losing or failing to delete a preview cannot abort a Full save.
        function expirePartial(store,key,loadedAt){
            const ignore=event=>event.preventDefault();
            try{
                const request=store.get(key+'|partial');
                request.onerror=ignore;
                request.onsuccess=()=>{
                    if(request.result?.loadedAt<=loadedAt){
                        try{store.delete(key+'|partial').onerror=ignore;}catch{/* Read checks the Full timestamp too. */}
                    }
                };
            }catch{/* Leave the separate partial key alone. */}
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
                let tx,value,failure=null,readTimer;
                const cancel=()=>{failure=new Error('Ranking cache operation cancelled.');try{tx.abort();}catch(_){/* A committed transaction cannot be rolled back. */}};
                const cleanup=()=>{if(readTimer!==undefined)window.clearTimeout(readTimer);signal?.removeEventListener('abort',cancel);db.close();};
                try {
                    aborted(signal);
                    tx=db.transaction(storeName,mode);
                    tx.oncomplete=()=>{cleanup();resolve(value);};
                    tx.onerror=()=>{failure=tx.error || failure;};
                    tx.onabort=()=>{cleanup();reject(failure || tx.error || new Error('Ranking cache transaction aborted.'));};
                    signal?.addEventListener('abort',cancel,{once:true});
                    // A database can open normally while a different tab holds
                    // the store lock. Don't keep startup waiting indefinitely.
                    if(mode==='readonly')readTimer=window.setTimeout(()=>{
                        failure=new Error('Ranking cache read timed out.');
                        try{tx.abort();}catch{/* The completion event is already pending. */}
                    },3000);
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
        const hour=3600000,day=24*hour,maxHistoryEntries=256;
        // Bit order follows the five score columns of the existing packed tuple.
        const allScores=(1<<PLAYER_SNAPSHOT_SCORES.length)-1;
        // Public export membership differs from the ranking roster. Keep just
        // the numeric fields, in separate blobs that player reads never open.
        function checkedRoster(rows,copy=false){
            if(!Array.isArray(rows)||!rows.length||rows.length>continentMaximumRows)return null;
            const ids=new Set(),result=copy?[]:rows;
            for(const row of rows){
                if(!Array.isArray(row)||row.length!==8)return null;
                const [id,tribe,villages,points]=row;
                if(!validId(id)||ids.has(id)||tribe!=='0'&&!validId(tribe)||
                    !validSnapshotScore(villages)||!validSnapshotScore(points))return null;
                for(let i=4;i<8;i++)if(row[i]!==null&&!validSnapshotScore(row[i]))return null;
                ids.add(id);
                if(copy)result.push([...row]);
            }
            return result;
        }
        function addTribes(next,rows){
            if(rows==null||Array.isArray(rows)&&!rows.length)return;
            next.roster=checkedRoster(rows,true);
            if(!next.roster)throw new Error('Invalid tribe roster.');
            next.meta.tribeCount=next.roster.length;
        }
        function memberPositionData(roster,positions){
            if(!positions||Object.prototype.toString.call(positions)!=='[object Object]')return null;
            const occupied=new Uint8Array(continentMaximumRows),result={};
            let count=0;
            for(const [id,tribe] of roster){
                if(tribe==='0'||!Object.hasOwn(positions,id))continue;
                const villages=positions[id];
                if(!Array.isArray(villages)||!villages.length||villages.length>continentMaximumRows-count)return null;
                for(const position of villages){
                    if(!validPosition(position)||occupied[position])return null;
                    occupied[position]=1;
                }
                result[id]=[...villages];
                count+=villages.length;
            }
            return {positions:result,count};
        }
        function copyTribeCounts(entry,meta){
            if(Number.isInteger(entry?.tribeCount)&&entry.tribeCount>0&&entry.tribeCount<=continentMaximumRows){
                meta.tribeCount=entry.tribeCount;
                if(Number.isInteger(entry.positionCount)&&entry.positionCount>=0&&entry.positionCount<=continentMaximumRows){
                    meta.positionCount=entry.positionCount;
                }
            }
            return meta;
        }
        function tribeBlob(context,item,kind,receive){
            const {key,get}=context,{loadedAt,fullLoadedAt}=item;
            get([key,loadedAt,kind],blob=>{
                const valid=blob?.schema===schema&&blob.key===key&&blob.loadedAt===loadedAt&&blob.fullLoadedAt===fullLoadedAt;
                receive(valid?blob:null);
            });
        }
        function readRoster(context,item,receive){
            if(!item?.tribeCount)return receive(null);
            tribeBlob(context,item,'tribe',blob=>{
                receive(blob?.roster?.length===item.tribeCount?checkedRoster(blob.roster):null);
            });
        }
        function readTribes(context,time,receive){
            const item=context.entries.find(entry=>entry.loadedAt===time);
            readRoster(context,item,roster=>{
                if(!roster)return receive(null);
                const result={loadedAt:time,roster,positions:null};
                if(item.positionCount===undefined)return receive(result);
                tribeBlob(context,item,'tribeMap',blob=>{
                    const map=memberPositionData(roster,blob?.positions);
                    if(map?.count===item.positionCount)result.positions=map.positions;
                    receive(result);
                });
            });
        }
        function checkedIndex(index,key) {
            if(index?.schema!==schema || index.key!==key || !Array.isArray(index.entries) || index.entries.length>maxHistoryEntries)return null;
            const entries=[];
            for(const item of index.entries){
                if(!item || !validTime(item.loadedAt) || !validTime(item.fullLoadedAt) || item.fullLoadedAt>item.loadedAt ||
                    !Number.isInteger(item.count) || item.count<0 || item.count>500000 || typeof item.stats!=='boolean' ||
                    entries.length && entries.at(-1).loadedAt<=item.loadedAt)return null;
                const {loadedAt,fullLoadedAt,count,stats,scoreMask}=item;
                if(scoreMask!==undefined&&(!Number.isInteger(scoreMask)||scoreMask<0||scoreMask>allScores||Boolean(scoreMask)!==stats))return null;
                entries.push(copyTribeCounts(item,{loadedAt,fullLoadedAt,count,stats,scoreMask}));
            }
            return entries;
        }
        function access(base,includeVillages,mode,signal,operation,timelineOnly=false) {
            if(typeof includeVillages!=='boolean')throw new Error('Invalid ranking cache mode.');
            const world=worldFor(base),key=includeVillages?world:world+'|resources';
            return transaction(mode,(store,done,fail)=>{
                const get=(id,receive)=>{
                    const request=store.get(id);
                    request.onsuccess=()=>{try{receive(request.result);}catch(error){fail(error);}};
                };
                get(key+'|history',index=>{
                    const entries=checkedIndex(index,key);
                    const startedAt=validTime(index?.startedAt)&&index.startedAt<=entries?.[0]?.loadedAt?index.startedAt:undefined;
                    const context={store,done,get,key,world,startedAt,entries:entries||[],corrupt:index!==undefined&&!entries};
                    // New indexes pin both compact full snapshots. Only legacy modes
                    // need to read the entire saved ranking to find missing dates.
                    if(timelineOnly && entries?.length && index.indexedFull===true)operation(context);
                    else get(key,snapshot=>operation({...context,snapshot}));
                });
            },signal);
        }
        function observation(rows,loadedAt,fullLoadedAt) {
            const full=loadedAt===fullLoadedAt,ids=new Set();
            let scoreMask=0;
            if(!Array.isArray(rows) || rows.length>500000)throw new Error('Invalid history roster.');
            // Tuple order is ID, points, ODA, ODD, ODS, OD total and, for full reads,
            // scavenged, plundered, villages, tribe ID. No names, URLs or game context.
            const data=Array.from(rows,row=>{
                if(!row || !validId(row.id) || ids.has(row.id) || row.pending && Object.values(row.pending).some(Boolean))throw new Error('Invalid or duplicate history player.');
                ids.add(row.id);
                const values=[row.id];
                for(const [i,field] of PLAYER_SNAPSHOT_SCORES.entries()){
                    const value=row[field];
                    if(value!==null && !validSnapshotScore(value))throw new Error('Invalid or incomplete history scores.');
                    if(value!==null)scoreMask|=1<<i;
                    values.push(value);
                }
                if(full)values.push(row.scavenge,row.loot,row.villages,row.tribe?.id??null);
                return values;
            });
            return {meta:{loadedAt,fullLoadedAt,count:data.length,stats:Boolean(scoreMask),scoreMask},data};
        }
        function unpack(blob,key,item) {
            const {loadedAt,fullLoadedAt,count}=item,full=loadedAt===fullLoadedAt;
            if(blob?.schema!==schema || blob.key!==key || blob.loadedAt!==loadedAt || blob.fullLoadedAt!==fullLoadedAt ||
                !Array.isArray(blob.data) || blob.data.length!==count)return null;
            const ids=new Set(),records=[],stats=[];
            let scoreMask=0;
            for(const values of blob.data){
                if(!Array.isArray(values) || values.length!==(full?10:6))return null;
                const id=values[0];
                if(!validId(id) || ids.has(id))return null;
                ids.add(id);
                const scores={id};
                for(const [i,field] of PLAYER_SNAPSHOT_SCORES.entries()){
                    const value=values[i+1];
                    if(value!==null && !validSnapshotScore(value))return null;
                    if(value!==null)scoreMask|=1<<i;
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
            if(item.stats!==Boolean(scoreMask)||item.scoreMask!==undefined&&item.scoreMask!==scoreMask)return null;
            return {records,stats,ids};
        }
        function retain(entries,fullLoadedAt,statsLoadedAt,previousAt) {
            const keep=new Set([fullLoadedAt,statsLoadedAt]);
            if(previousAt)keep.add(previousAt);
            // Quick scores cannot age out records. A score from a different
            // export cannot fill a gap in a particular category's history.
            const scores=entries.filter(item=>item.stats);
            const timelines=[[entries.filter(isFull),fullLoadedAt],[scores,statsLoadedAt]];
            for(let i=0;i<PLAYER_SNAPSHOT_SCORES.length;i++){
                const source=scores.filter(item=>item.scoreMask&(1<<i));
                if(source.length&&source.length!==scores.length)timelines.push([source,statsLoadedAt]);
            }
            // Reserve the current comparison windows first in case sparse
            // categories and legacy observations together hit the index bound.
            for(const [source,latest] of timelines)for(const days of [1,7,30]){
                const candidate=source.find(item=>eligible(item.loadedAt,latest,days));
                if(candidate)keep.add(candidate.loadedAt);
            }
            for(const [source,latest] of timelines){
                const buckets=new Set();
                let newer=Infinity;
                for(const [i,entry] of source.entries()){
                    const age=latest-entry.loadedAt;
                    if(age<0 || age>31*day)continue;
                    const size=age<=day?hour:age<=7*day?12*hour:day;
                    const bucket=size+'|'+Math.floor(entry.loadedAt/size);
                    // A sample covers targets from its timestamp through the next 24h.
                    // Drop it only if the retained newer and next older samples cover
                    // that entire interval. This also pins both sides of sparse gaps.
                    if(!buckets.has(bucket) || !source[i+1] || newer-source[i+1].loadedAt>day){
                        keep.add(entry.loadedAt);
                        newer=entry.loadedAt;
                        buckets.add(bucket);
                    }
                }
            }
            // Older indexes have only an any-score flag. Keep those existing
            // compact readings within the horizon without scanning every blob.
            for(const item of scores){
                if(item.scoreMask===undefined&&statsLoadedAt-item.loadedAt<=31*day)keep.add(item.loadedAt);
            }
            return keep.size<=maxHistoryEntries?keep:new Set([...keep].slice(0,maxHistoryEntries));
        }
        function saveObservation({store,key,entries},next,legacy,previousAt,startedAt) {
            const additions=new Map([[next.meta.loadedAt,next]]);
            for(const old of legacy){
                if(old && !additions.has(old.loadedAt) && !entries.some(entry=>entry.loadedAt===old.loadedAt)){
                    additions.set(old.loadedAt,observation(old.rows,old.loadedAt,old.loadedAt));
                }
            }
            const combined=entries.filter(item=>!additions.has(item.loadedAt));
            for(const {meta} of additions.values())combined.push(meta);
            combined.sort((a,b)=>b.loadedAt-a.loadedAt);
            const keep=retain(combined,next.meta.fullLoadedAt,next.meta.loadedAt,previousAt);
            for(const item of entries)if(!keep.has(item.loadedAt)){
                store.delete([key,item.loadedAt]);
                store.delete([key,item.loadedAt,'tribe']);
                store.delete([key,item.loadedAt,'tribeMap']);
            }
            if(next.roster){
                const {loadedAt,fullLoadedAt}=next.meta;
                store.put({schema,key,loadedAt,fullLoadedAt,roster:next.roster},[key,loadedAt,'tribe']);
            }
            for(const [time,{meta,data}] of additions){
                if(keep.has(time))store.put({schema,key,loadedAt:time,fullLoadedAt:meta.fullLoadedAt,data},[key,time]);
            }
            store.put({schema,key,indexedFull:true,startedAt,entries:combined.filter(item=>keep.has(item.loadedAt))},key+'|history');
        }
        const staleRanking=()=>Object.assign(new Error('Stale or invalid ranking cache. Reload the latest saved ranking.'),{code:'STALE_RANKING_SNAPSHOT'});
        // A suspended tab can finish after a later collection. Check the last
        // committed start inside the write transaction, across both kinds of
        // ranking saves. Older indexes have only the completion timestamp.
        function checkOrder(context,fullAt,loadedAt,startedAt=loadedAt){
            const indexedAt=context.entries[0]?.loadedAt;
            const latest=Math.max(fullAt||0,indexedAt||0);
            const lastStart=latest===indexedAt?context.startedAt??latest:latest;
            if(!validTime(startedAt)||startedAt>loadedAt||lastStart>=startedAt||latest>=loadedAt)throw staleRanking();
            return startedAt;
        }
        function requireFull({snapshot,world,entries,corrupt},includeVillages,fullLoadedAt) {
            if(corrupt || !validTime(fullLoadedAt) || snapshot?.loadedAt!==fullLoadedAt ||
                entries[0]?.fullLoadedAt>fullLoadedAt)throw staleRanking();
            const current=normalizedSnapshot(snapshot,null,world,includeVillages);
            if(!current)throw staleRanking();
            return current;
        }
        const isFull=item=>item.loadedAt===item.fullLoadedAt;
        const eligible=(time,source,days)=>validTime(source) && time<=source-days*day && time>=source-(days+1)*day;
        function embeddedPrevious({snapshot,world,entries},includeVillages) {
            // An older compact index could omit the embedded previous full.
            const raw=snapshot?.previous;
            return entries.find(item=>isFull(item)&&item.loadedAt===raw?.loadedAt)
                || normalizedSnapshot(raw,null,world,includeVillages);
        }
        function timeline({snapshot,world,entries},includeVillages) {
            if(!snapshot)return {choices:entries,legacy:new Map()};
            const legacy=new Map();
            for(const raw of [snapshot,snapshot.previous]){
                const old=normalizedSnapshot(raw,null,world,includeVillages);
                if(old)legacy.set(old.loadedAt,observation(old.rows,old.loadedAt,old.loadedAt));
            }
            const choices=entries.filter(entry=>!legacy.has(entry.loadedAt));
            for(const {meta} of legacy.values())choices.push(meta);
            choices.sort((a,b)=>b.loadedAt-a.loadedAt);
            return {choices,legacy};
        }
        function readObservation({key,get},legacy,item,receive){
            const {loadedAt}=item,old=legacy.get(loadedAt);
            const consume=blob=>receive(unpack(blob,key,item));
            if(old)consume({schema,key,loadedAt,fullLoadedAt:loadedAt,data:old.data});
            else get([key,loadedAt],consume);
        }
        function selectPeriod(context,{choices,legacy},days,fullLoadedAt,statsLoadedAt,matches,receive){
            const result={records:null,stats:null};
            // Read just the nearest applicable blobs. A damaged sample is never treated as zero.
            let cursor=0;
            function advance(){
                while(cursor<choices.length){
                    const item=choices[cursor++],{loadedAt}=item;
                    const records=!result.records && isFull(item) && eligible(loadedAt,fullLoadedAt,days);
                    const stats=!result.stats && item.stats && eligible(loadedAt,statsLoadedAt,days);
                    if(!records && !stats)continue;
                    readObservation(context,legacy,item,decoded=>{
                        if(decoded && records)result.records={rows:decoded.records,loadedAt};
                        if(decoded && stats && (!matches||matches(decoded.stats)))result.stats={rows:decoded.stats,loadedAt};
                        advance();
                    });
                    return;
                }
                receive(result);
            }
            advance();
        }
        function describeTimeline({choices},fullLoadedAt,statsLoadedAt){
            const periods={};
            for(const days of [1,7,30]){
                periods[days]={
                    records:choices.find(item=>isFull(item)&&eligible(item.loadedAt,fullLoadedAt,days))?.loadedAt??null,
                    stats:choices.find(item=>item.stats&&eligible(item.loadedAt,statsLoadedAt,days))?.loadedAt??null
                };
            }
            // Estimate only this mode from row counts. Packed numeric tuples and
            // the two retained public rosters have very different storage costs.
            let bytes=0,rosters=0;
            for(const item of choices){
                bytes+=128+item.count*(isFull(item)?80:48);
                if(item.tribeCount)bytes+=128+item.tribeCount*64;
                if(item.positionCount!==undefined)bytes+=128+item.positionCount*16;
                if(isFull(item)&&rosters++<2)bytes+=128+item.count*256;
            }
            const storedAt=choices.find(isFull)?.loadedAt??null;
            const retained=storedAt&&choices[0].fullLoadedAt===storedAt&&!isFull(choices[0])?2:1;
            return {count:choices.length,oldestAt:choices.at(-1)?.loadedAt??null,bytes,periods,storedAt,retained};
        }
        async function readPlayersHistory(base,{ids,includeVillages=true,fullLoadedAt,statsLoadedAt=fullLoadedAt,currentRows,signal}={}) {
            aborted(signal);
            if(!Array.isArray(ids)||!ids.length||ids.length>5||!validTime(fullLoadedAt)||
                statsLoadedAt!==null&&(!validTime(statsLoadedAt)||statsLoadedAt<fullLoadedAt)){
                throw new Error('Invalid player history selection.');
            }
            const histories=new Map();
            for(const id of ids){
                if(!validId(id)||histories.has(id))throw new Error('Invalid player history selection.');
                histories.set(id,[]);
            }
            const matches=currentRows&&statsLoadedAt?scoreMatcher(currentRows):null;
            return access(base,includeVillages,'readonly',signal,context=>{
                const {choices,legacy}=timeline(context,includeVillages);
                // A newer refresh in another tab must not extend the displayed
                // timeline. Decode one observation at a time for the whole selection.
                let cursor=choices.length;
                function advance(){
                    if(!cursor)return context.done(histories);
                    const item=choices[--cursor];
                    if(item.fullLoadedAt>fullLoadedAt||item.loadedAt>(statsLoadedAt??fullLoadedAt))return context.done(histories);
                    readObservation(context,legacy,item,decoded=>{
                        // The comparison date is shared with the main ranking,
                        // even when a score is missing for every selected player.
                        const comparableStats=Boolean(decoded&&statsLoadedAt&&item.stats&&(!matches||matches(decoded.stats)));
                        const selected=new Map();
                        if(decoded)for(let i=0;i<decoded.stats.length;i++){
                            const scores=decoded.stats[i];
                            if(!histories.has(scores.id))continue;
                            // Both arrays follow the same packed order. Quick has no records.
                            selected.set(scores.id,{scores,record:decoded.records[i]});
                            if(selected.size===histories.size)break;
                        }
                        for(const [id,samples] of histories){
                            const {record,scores}=selected.get(id)||{};
                            samples.push({
                                loadedAt:item.loadedAt,fullLoadedAt:item.fullLoadedAt,full:isFull(item),
                                valid:Boolean(decoded),comparableStats,...playerScores(scores||{}),
                                total:record?.total??null,loot:record?.loot??null,scavenge:record?.scavenge??null,
                                villages:includeVillages?record?.villages??null:null,rank:record?.rank??null
                            });
                        }
                        advance();
                    });
                }
                advance();
            },true);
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
            async readPartial(base,{includeVillages=true,signal}={}) {
                return access(base,includeVillages,'readonly',signal,({world,key,entries,snapshot,get,done})=>{
                    const fullAt=entries[0]?.fullLoadedAt??snapshot?.loadedAt??0;
                    get(key+'|partial',saved=>done(saved?.loadedAt>fullAt?storedPartial(saved,base,world,includeVillages):null));
                },true);
            },
            async writePartial(base,partial,{signal}={}) {
                aborted(signal);
                const saved=normalizePartial(partial,null,worldFor(base));
                const {includeVillages,loadedAt}=saved;
                // Check both dates in the same transaction. Quick may have
                // finished after this partial, but it does not replace records.
                return access(base,includeVillages,'readwrite',signal,({world,key,entries,snapshot,get,store,done})=>{
                    if((entries[0]?.fullLoadedAt??snapshot?.loadedAt??0)>=loadedAt)return done(false);
                    get(key+'|partial',prior=>{
                        if(prior?.loadedAt>=loadedAt&&storedPartial(prior,null,world,includeVillages))return done(false);
                        store.put({schema,...saved},key+'|partial');
                        done(true);
                    });
                },true);
            },
            async read(base,{includeVillages=true,signal,fullAfter}={}) {
                return access(base,includeVillages,'readonly',signal,({snapshot,world,key,entries,get,done})=>{
                    // A coverage check only needs a more recent Full. Skip
                    // profile URLs, comparisons and Quick statistics for it.
                    if(fullAfter!==undefined){
                        if(!(snapshot?.loadedAt>fullAfter))return done(null);
                        return done(normalizedSnapshot(snapshot,null,world,includeVillages)??null);
                    }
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
                const records=publicRecords(normalizeRows(rows,null));
                const next=observation(records,loadedAt,loadedAt);
                addTribes(next,options.tribeRoster);
                return access(base,includeVillages,'readwrite',options.signal,context=>{
                    const {world,key,store,snapshot,done}=context;
                    const previous=normalizedSnapshot(snapshot,base,world,includeVillages);
                    const startedAt=checkOrder(context,previous?.loadedAt,loadedAt,options.startedAt);
                    const saved={schema,world,complete:true,loadedAt,includeVillages,rows:records};
                    if(previous)saved.previous={schema,world,complete:true,loadedAt:previous.loadedAt,includeVillages,rows:publicRecords(previous.rows)};
                    saveObservation(context,next,[previous,embeddedPrevious(context,includeVillages)],previous?.loadedAt,startedAt);
                    store.put(saved,key);
                    expirePartial(store,key,loadedAt);
                    done({previous});
                });
            },
            async checkQuick(base,{includeVillages=true,fullLoadedAt,signal}={}) {
                return access(base,includeVillages,'readonly',signal,context=>{
                    if(!requireFull(context,includeVillages,fullLoadedAt).rows.length)throw staleRanking();
                });
            },
            async describe(base,{includeVillages=true,fullLoadedAt,statsLoadedAt,currentRows}={}) {
                return access(base,includeVillages,'readonly',undefined,context=>{
                    const history=timeline(context,includeVillages);
                    if(fullLoadedAt===undefined)fullLoadedAt=history.choices.find(isFull)?.loadedAt;
                    if(statsLoadedAt===undefined)statsLoadedAt=history.choices.find(item=>item.stats)?.loadedAt;
                    const summary=describeTimeline(history,fullLoadedAt,statsLoadedAt);
                    // The panel must report the same usable samples as readHistory,
                    // even if an indexed blob is missing or damaged.
                    if(!currentRows)return context.done(summary);
                    const matches=statsLoadedAt?scoreMatcher(currentRows):null;
                    const periods=[1,7,30].filter(days=>summary.periods[days].records||summary.periods[days].stats);
                    function verify(){
                        if(!periods.length)return context.done(summary);
                        const days=periods.shift();
                        selectPeriod(context,history,days,fullLoadedAt,statsLoadedAt,matches,({records,stats})=>{
                            summary.periods[days]={records:records?.loadedAt??null,stats:stats?.loadedAt??null};
                            verify();
                        });
                    }
                    verify();
                },true);
            },
            async clearHistory(base,{includeVillages=true,fullLoadedAt,signal}={}) {
                return access(base,includeVillages,'readwrite',signal,context=>{
                    const {key,store,entries,world,get}=context;
                    const current=requireFull(context,includeVillages,fullLoadedAt);
                    const latest=entries[0];
                    const clear=overlay=>{
                        const full=observation(current.rows,fullLoadedAt,fullLoadedAt);
                        copyTribeCounts(entries.find(item=>item.loadedAt===fullLoadedAt),full.meta);
                        const retained=overlay?[latest,full.meta]:[full.meta];
                        // Only the keys of compact samples in the selected mode may
                        // be removed. Include orphaned samples left by an old index.
                        const range=window.IDBKeyRange?.bound([key,0],[key,Number.MAX_SAFE_INTEGER]);
                        const keys=store.getAllKeys(range);
                        keys.onsuccess=()=>{
                            for(const id of keys.result){
                                if(Array.isArray(id)&&id[0]===key&&validTime(id[1])&&
                                    (id.length===2||id.length===3&&['tribe','tribeMap'].includes(id[2]))&&
                                    !retained.some(item=>item.loadedAt===id[1]))store.delete(id);
                            }
                        };
                        store.put({schema,key,loadedAt:fullLoadedAt,fullLoadedAt,data:full.data},[key,fullLoadedAt]);
                        store.put({schema,key,indexedFull:true,startedAt:context.startedAt,entries:retained},key+'|history');
                        store.put({schema,world,complete:true,includeVillages,loadedAt:fullLoadedAt,rows:publicRecords(current.rows)},key);
                        // The clearing tab may have missed a Quick update. Return the
                        // exact overlay kept by this transaction once it commits.
                        context.done(overlay?{loadedAt:latest.loadedAt,rows:overlay.stats}:null);
                    };
                    if(latest?.fullLoadedAt===fullLoadedAt&&latest.loadedAt>fullLoadedAt){
                        get([key,latest.loadedAt],blob=>{
                            const quick=unpack(blob,key,latest);
                            if(!quick || quick.ids.size!==current.rows.length || !current.rows.every(row=>quick.ids.has(row.id)))throw staleRanking();
                            clear(quick);
                        });
                    }else clear(null);
                });
            },
            async writeQuick(base,rows,loadedAt,{includeVillages=true,fullLoadedAt,signal,startedAt=loadedAt,tribeRoster}={}) {
                aborted(signal);
                if(!validTime(fullLoadedAt) || !validTime(loadedAt) || loadedAt<=fullLoadedAt)throw new Error('Invalid or stale quick update time.');
                const next=observation(rows,loadedAt,fullLoadedAt);
                addTribes(next,tribeRoster);
                return access(base,includeVillages,'readwrite',signal,context=>{
                    const current=requireFull(context,includeVillages,fullLoadedAt);
                    checkOrder(context,fullLoadedAt,loadedAt,startedAt);
                    const ids=new Set(next.data.map(values=>values[0]));
                    if(!ids.size || ids.size!==current.rows.length || current.rows.some(row=>!ids.has(row.id)))throw new Error('Quick update must match the complete ranking roster.');
                    const previous=embeddedPrevious(context,includeVillages);
                    saveObservation(context,next,[current,previous],previous?.loadedAt,startedAt);
                });
            },
            async writeTribeMap(base,{includeVillages=true,loadedAt,positions,signal}={}){
                aborted(signal);
                if(!validTime(loadedAt))throw new Error('Invalid tribe map time.');
                return access(base,includeVillages,'readwrite',signal,context=>{
                    const {key,store,entries,done,startedAt}=context;
                    const item=entries.find(entry=>entry.loadedAt===loadedAt);
                    // A late map cannot recreate an observation pruned or
                    // cleared while its download was in flight.
                    readRoster(context,item,roster=>{
                        if(!roster)return done(false);
                        const map=memberPositionData(roster,positions);
                        if(!map)throw new Error('Invalid tribe village positions.');
                        item.positionCount=map.count;
                        store.put({schema,key,loadedAt,fullLoadedAt:item.fullLoadedAt,positions:map.positions},[key,loadedAt,'tribeMap']);
                        store.put({schema,key,indexedFull:true,startedAt,entries},key+'|history');
                        done(true);
                    });
                },true);
            },
            async readTribeHistory(base,{includeVillages=true,loadedAt,previousAt=null,signal}={}){
                aborted(signal);
                if(loadedAt==null)return {current:null,previous:null};
                if(!validTime(loadedAt)||previousAt!=null&&(!validTime(previousAt)||previousAt>=loadedAt)){
                    throw new Error('Invalid tribe history dates.');
                }
                return access(base,includeVillages,'readonly',signal,context=>{
                    readTribes(context,loadedAt,current=>{
                        if(previousAt==null)return context.done({current,previous:null});
                        readTribes(context,previousAt,previous=>context.done({current,previous}));
                    });
                },true);
            },
            readPlayersHistory,
            async readPlayerHistory(base,{id,...options}={}) {
                const histories=await readPlayersHistory(base,{...options,ids:[id]});
                return histories.get(id);
            },
            async readHistory(base,{includeVillages=true,days,fullLoadedAt,statsLoadedAt=fullLoadedAt,currentRows}={}) {
                if(![1,7,30].includes(days) || !validTime(fullLoadedAt) || (statsLoadedAt!==null && !validTime(statsLoadedAt)))throw new Error('Invalid history comparison period.');
                const matches=currentRows&&statsLoadedAt?scoreMatcher(currentRows):null;
                return access(base,includeVillages,'readonly',undefined,context=>{
                    selectPeriod(context,timeline(context,includeVillages),days,fullLoadedAt,statsLoadedAt,matches,context.done);
                },true);
            }
        };
    }
