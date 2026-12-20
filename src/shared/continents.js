    const continentMaximumBytes=100*1024*1024,continentMaximumRows=1000000;
    const continentId=value=>typeof value==='string' && /^[1-9]\d{0,29}$/.test(value);
    function continentAborted(signal) {
        if(signal?.aborted) throw new Error('Map operation cancelled.');
    }
    function continentWorld(base) {
        const url=new URL(base);
        if(!['https:','http:'].includes(url.protocol) || url.username || url.password) throw new Error('Invalid continent world.');
        return url.origin;
    }
    const villageContinent=(x,y)=>String(10*Math.floor(y/100)+Math.floor(x/100)).padStart(2,'0');
    const validPosition=value=>Number.isInteger(value) && value>=0 && value<1000000;
    function parseContinentVillages(text) {
        if(typeof text!=='string' || !text.length || text.length>continentMaximumBytes || /[<>\u0000]/.test(text)) throw new Error('Invalid or oversized village export.');
        const rows=text.replace(/\r\n/g,'\n').split('\n');
        if(rows[rows.length-1]==='') rows.pop();
        if(!rows.length || rows.length>continentMaximumRows) throw new Error('Invalid village export size.');
        const villages=new Set(),continents=new Set(),players=Object.create(null),positions=Object.create(null);
        const occupied=new Uint8Array(1000000);
        for(const row of rows) {
            if(row.length>8192) throw new Error('Village export row is too large.');
            const fields=row.split(',');
            if(fields.length!==7) throw new Error('Invalid or truncated village export row.');
            const [id,name,x,y,player,points,rank]=fields;
            if(!continentId(id) || villages.has(id) || !name || name.length>4096 ||
                !/^(?:0|[1-9]\d{0,2})$/.test(x) || !/^(?:0|[1-9]\d{0,2})$/.test(y) ||
                !(player==='0' || continentId(player)) ||
                !/^(?:0|[1-9]\d*)$/.test(points) || !Number.isSafeInteger(Number(points)) ||
                !/^(?:0|[1-9]\d*)$/.test(rank) || !Number.isSafeInteger(Number(rank)) ||
                /[\r\n\t]/.test(name)) throw new Error('Invalid or duplicate village export row.');
            villages.add(id);
            // Both axes are in [0,999]. Store only the packed position for each owned village.
            const position=Number(x)*1000+Number(y);
            if(occupied[position]) throw new Error('Duplicate village position.');
            occupied[position]=1;
            const continent=villageContinent(Number(x),Number(y));
            continents.add(continent);
            if(player!=='0') {
                (players[player] ??= new Set()).add(continent);
                (positions[player] ??= []).push(position);
            }
        }
        const memberships=Object.create(null);
        for(const player of Object.keys(players)) memberships[player]=[...players[player]].sort();
        return {continents:[...continents].sort(),players:memberships,positions};
    }
    function nearestVillageDistances(index,x,y) {
        const distances=new Map();
        const axis=value=>typeof value==='string' && /^\d{1,3}$/.test(value) ? Number(value) : value;
        const originX=axis(x),originY=axis(y);
        if(!index?.positions || !Number.isInteger(originX) || originX<0 || originX>999 ||
            !Number.isInteger(originY) || originY<0 || originY>999) return distances;
        for(const id of Object.keys(index.positions)) {
            const villages=index.positions[id];
            if(!continentId(id) || !Array.isArray(villages)) continue;
            let nearest=Infinity;
            for(const position of villages) {
                if(!validPosition(position)) {nearest=Infinity;break;}
                const dx=Math.floor(position/1000)-originX,dy=position%1000-originY;
                nearest=Math.min(nearest,dx*dx+dy*dy);
            }
            if(nearest!==Infinity) distances.set(id,Math.sqrt(nearest));
        }
        return distances;
    }
    function loadContinents(options) {
        return loadMapExport(options,'/map/village.txt',parseContinentVillages);
    }
    async function loadMapExport({url,fetch,signal,timeoutMs=20000,pace},expectedPath,parse) {
        const target=new URL(url);
        continentWorld(url);
        if(target.pathname!==expectedPath || target.search || target.hash || typeof fetch!=='function' ||
            !Number.isSafeInteger(timeoutMs) || timeoutMs<=0) throw new Error('Invalid map request.');
        const attempt=()=>readMapExportAttempt(target,fetch,signal,timeoutMs,parse);
        try{return await attempt();}
        catch(error){
            if(signal?.aborted||error?.code!=='EXPORT_NETWORK')throw error;
            // Retry this file once in the same collection, through the same start gate.
            if(pace)await pace();else await pause(1000,signal);
            return attempt();
        }
    }
    async function readMapExportAttempt(target,fetch,signal,timeoutMs,parse) {
        continentAborted(signal);
        const controller=new AbortController();
        let timer,reader,stopped=false,rejectStopped,rejected;
        const stopPromise=new Promise((_,reject)=>{rejectStopped=reject;});
        const cancelBody=async body=>{
            try{await body?.cancel?.();}catch{/* Aborting the fetch may already have closed it. */}
        };
        const stop=error=>{
            if(stopped)return;
            stopped=true;controller.abort();
            if(reader&&!rejected)cancelBody(reader);
            rejectStopped(rejected||error);
        };
        const cancel=()=>stop(new Error('Map operation cancelled.'));
        signal?.addEventListener('abort',cancel,{once:true});
        timer=setTimeout(()=>stop(Object.assign(new Error('Map request timed out.'),{code:'EXPORT_NETWORK'})),timeoutMs);
        // Fetch and stream interruptions are recoverable. Keep decoding and
        // validation outside this catch because invalid UTF-8 also throws TypeError.
        const receive=async operation=>{
            try{return await operation();}
            catch(error){
                if(error?.name==='TypeError'&&!controller.signal.aborted&&!stopsCollection(error)){
                    throw Object.assign(new TypeError(error.message,{cause:error}),{code:'EXPORT_NETWORK'});
                }
                throw error;
            }
        };
        // A successful HTTP status can conceal a login or verification page.
        // Stop the whole collection before optional statistics can skip past it.
        const accessPage=()=>Object.assign(new Error('Received a page instead of game data. Check for login or verification.'),{code:'ACCESS_DENIED'});
        const read=async()=>{
            const response=await receive(()=>fetch(target.href,{credentials:'same-origin',cache:'no-store',redirect:'error',signal:controller.signal}));
            let text='';
            try{
                continentAborted(controller.signal);
                if(requestsPaused(response)||response.status>=400)throw responseFailure(response,'Map export');
                if(response.status===200&&/html/i.test(response.headers?.get('content-type')||''))throw accessPage();
                if(!response.ok || response.status!==200 || response.headers?.get('content-range')!=null || response.redirected || !response.url || new URL(response.url).href!==target.href)throw new Error('Invalid map export response.');
                const length=response.headers?.get('content-length');
                if(length && (!/^\d+$/.test(length) || Number(length)>continentMaximumBytes)) throw new Error('Map export is too large.');
                if(response.body?.getReader) {
                    reader=response.body.getReader();
                    const decoder=new TextDecoder('utf-8',{fatal:true});
                    let size=0;
                    while(true) {
                        continentAborted(controller.signal);
                        const chunk=await receive(()=>reader.read());
                        continentAborted(controller.signal);
                        if(chunk.done)break;
                        size+=chunk.value.byteLength;
                        if(size>continentMaximumBytes) throw new Error('Map export is too large.');
                        text+=decoder.decode(chunk.value,{stream:true});
                    }
                    text+=decoder.decode();
                }else text=await receive(()=>response.text());
                // Plain-text exports start with digits. Inspect mislabeled markup
                // without inserting it into a document or loading its resources.
                if(/^\s*</.test(text))throw accessPage();
            }catch(error){
                // Release rejected bodies before granting the next slot. A stalled cancellation
                // remains subject to the deadline but must not hide a server's rate limit.
                rejected=error;
                controller.abort();
                if(!stopped||!reader)await cancelBody(reader||response?.body);
                throw error;
            }finally{reader?.releaseLock?.();}
            continentAborted(controller.signal);
            return parse(text);
        };
        try {return await Promise.race([read(),stopPromise]);}
        finally {clearTimeout(timer);signal?.removeEventListener('abort',cancel);}
    }
    function normalizeContinentIndex(index) {
        const list=(value,allowed)=>{
            if(!Array.isArray(value) || !value.length || value.length>100) throw new Error('Invalid continent memberships.');
            let previous='';
            return Array.from(value,item=>{
                if(typeof item!=='string' || !/^\d{2}$/.test(item) || item<=previous || (allowed && !allowed.has(item))) throw new Error('Invalid continent memberships.');
                previous=item;return item;
            });
        };
        if(!index || typeof index!=='object') throw new Error('Invalid continent index.');
        const continents=list(index.continents),allowed=new Set(continents),players=Object.create(null);
        if(!index.players || typeof index.players!=='object' || Array.isArray(index.players)) throw new Error('Invalid continent players.');
        const ids=Object.keys(index.players);
        if(ids.length>continentMaximumRows) throw new Error('Too many continent players.');
        for(const id of ids) {
            if(!continentId(id)) throw new Error('Invalid continent player ID.');
            players[id]=list(index.players[id],allowed);
        }
        // Existing membership-only snapshots still provide filters until a fresh map is loaded.
        if(index.positions===undefined) return {continents,players};
        if(!index.positions || typeof index.positions!=='object' || Array.isArray(index.positions) ||
            Object.keys(index.positions).length!==ids.length) throw new Error('Invalid village positions.');
        const positions=Object.create(null),occupied=new Uint8Array(1000000);
        let count=0;
        for(const id of ids) {
            const values=index.positions[id];
            if(!Object.hasOwn(index.positions,id) || !Array.isArray(values) || !values.length ||
                count+values.length>continentMaximumRows) throw new Error('Invalid player village positions.');
            count+=values.length;
            const memberships=new Set();
            positions[id]=Array.from(values,position=>{
                if(!validPosition(position) || occupied[position]) throw new Error('Invalid or duplicate village position.');
                occupied[position]=1;
                memberships.add(villageContinent(Math.floor(position/1000),position%1000));
                return position;
            });
            if(memberships.size!==players[id].length || players[id].some(value=>!memberships.has(value))) {
                throw new Error('Village positions disagree with continent memberships.');
            }
        }
        return {continents,players,positions};
    }
    function createContinentCache(window) {
        const databaseName='sg-combined-continent-cache',storeName='snapshots';
        function snapshotFor(value,world) {
            if(!value || value.schema!==1 || value.world!==world || !Number.isSafeInteger(value.loadedAt) ||
                value.loadedAt<=0 || Number.isNaN(new Date(value.loadedAt).getTime())) throw new Error('Invalid continent cache snapshot.');
            return {schema:1,world,loadedAt:value.loadedAt,...normalizeContinentIndex(value)};
        }
        function open(signal) {
            return new Promise((resolve,reject)=>{
                let finished=false,timer,opened;
                const finish=(error,db)=>{
                    if(finished){db?.close();return;}
                    finished=true;window.clearTimeout(timer);signal?.removeEventListener('abort',cancel);
                    if(error){opened?.close();reject(error);}else resolve(db);
                };
                const cancel=()=>finish(new Error('Continent cache operation cancelled.'));
                try {
                    continentAborted(signal);
                    if(!window.indexedDB) throw new Error('Continent cache storage is unavailable.');
                    signal?.addEventListener('abort',cancel,{once:true});
                    timer=window.setTimeout(()=>finish(new Error('Continent cache storage timed out.')),3000);
                    const request=window.indexedDB.open(databaseName,1);
                    request.onblocked=()=>finish(new Error('Continent cache storage is blocked.'));
                    request.onerror=()=>finish(request.error || new Error('Continent cache could not open.'));
                    request.onupgradeneeded=()=>{
                        if(finished){request.transaction?.abort();return;}
                        opened=request.result;
                        try {if(!opened.objectStoreNames.contains(storeName)) opened.createObjectStore(storeName);}
                        catch(error){request.transaction?.abort();finish(error);}
                    };
                    request.onsuccess=()=>{opened=request.result;opened.onversionchange=()=>opened.close();finish(null,opened);};
                }catch(error){finish(error);}
            });
        }
        async function transaction(mode,key,value,signal,startedAt) {
            const db=await open(signal);
            return new Promise((resolve,reject)=>{
                let tx,result,failure,timer,finished=false;
                const finish=error=>{
                    if(finished)return;
                    finished=true;window.clearTimeout(timer);signal?.removeEventListener('abort',cancel);db.close();
                    if(error)reject(error);else resolve(result);
                };
                const abort=error=>{
                    failure=error;
                    try{tx.abort();}
                    catch(cause){
                        // A commit can be final while its completion event is queued.
                        if(cause.name!=='InvalidStateError')finish(error);
                    }
                };
                const cancel=()=>abort(new Error('Continent cache operation cancelled.'));
                try {
                    continentAborted(signal);
                    tx=db.transaction(storeName,mode);
                    tx.oncomplete=()=>finish();
                    tx.onerror=()=>{failure=tx.error || failure;};
                    tx.onabort=()=>finish(failure || tx.error || new Error('Continent cache transaction aborted.'));
                    signal?.addEventListener('abort',cancel,{once:true});
                    timer=window.setTimeout(()=>abort(new Error('Continent cache transaction timed out.')),3000);
                    const store=tx.objectStore(storeName);
                    const request=store.get(key);
                    request.onsuccess=()=>{
                        const previous=request.result;
                        if(mode==='readonly'){result=previous;return;}
                        // The map is shared by every collection and village mode.
                        // Check and replace it in this same transaction.
                        if(previous?.world===key&&previous.schema===1&&Number.isSafeInteger(previous.loadedAt)&&
                            (startedAt!==undefined||previous.startedAt!==undefined)){
                            const prior=Number.isSafeInteger(previous.startedAt)&&previous.startedAt>0&&
                                previous.startedAt<=previous.loadedAt?previous.startedAt:previous.loadedAt;
                            if(previous.loadedAt>=value.loadedAt||prior>=(startedAt??value.loadedAt)){
                                abort(Object.assign(new Error('A newer map is already saved.'),{code:'STALE_MAP_SNAPSHOT'}));
                                return;
                            }
                        }
                        try{
                            store.put(startedAt===undefined?value:{...value,startedAt},key);
                            result=value;
                        }catch(error){abort(error);}
                    };
                    request.onerror=()=>{failure=request.error;};
                }catch(error){if(tx)abort(error);else finish(error);}
            });
        }
        return {
            async read(base) {
                const world=continentWorld(base),saved=await transaction('readonly',world);
                if(!saved)return null;
                try{return snapshotFor(saved,world);}catch(_){return null;}
            },
            async write(base,index,loadedAt,{signal,startedAt}={}) {
                continentAborted(signal);
                const world=continentWorld(base),{continents,players,positions}=index;
                const snapshot=snapshotFor({schema:1,world,loadedAt,continents,players,positions},world);
                if(startedAt!==undefined&&(!Number.isSafeInteger(startedAt)||startedAt<=0||startedAt>loadedAt)){
                    throw new Error('Invalid map collection start.');
                }
                return transaction('readwrite',world,snapshot,signal,startedAt);
            }
        };
    }

