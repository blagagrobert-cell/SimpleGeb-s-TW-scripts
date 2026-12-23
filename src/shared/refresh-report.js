    // A best-effort local receipt never grants or delays a collection. Persist
    // fixed codes only, since errors can contain private URLs or page content.
    function createRefreshReport(window,add,statusCopy,settings) {
        const key='sg-combined-records:last-refresh:v1';
        const detail=add('div',undefined,settings),warning=add('span',undefined,statusCopy);
        detail.dataset.role='last-refresh';warning.dataset.role='refresh-warning';
        warning.setAttribute('aria-live','polite');
        const actions={full:'Full Refresh',quick:'Quick Refresh',map:'Map refresh'};
        const stages={rankings:'rankings',statistics:'statistics',today:'Today',map:'map',saving:'local save'};
        const messages={
            pending:'No recorded result. Check other tabs.',
            timeout:'Storage timed out before the start. No hourly refresh used.',
            blocked:'Storage unavailable before the start. No hourly refresh used.',
            cancelled:'Cancelled.',
            limited:'The server paused requests.',
            access:'The game returned a login, verification or error page.',
            changed:'The ranking changed or was incomplete.',
            partial:'The server returned a partial ranking page.',
            format:'Ranking page could not be verified.',
            stale:'A newer saved ranking was found.',
            staleMap:'A newer saved map was found.',
            offline:'Offline after the hourly refresh started.',
            network:'Request failed or timed out.',
            export:'The public data was missing or invalid.',
            storage:'Could not save locally.',
            failed:'Could not complete the refresh.',
            saved:'Saved.'
        };
        const validHttp=value=>value===206||Number.isInteger(value)&&value>=400&&value<=599;
        let current,latestReport,displayedMode,savedAt=0,closed=false;
        function read(){
            try{
                const raw=window.localStorage.getItem(key);
                if(!raw||raw.length>512)return null;
                const data=JSON.parse(raw);
                const code=(list,value)=>typeof value==='string'&&Object.hasOwn(list,value);
                if(!Number.isSafeInteger(data?.at)||data.at<=0||data.at>Date.now()||
                    !code(actions,data.action)||!code(stages,data.stage)||!code(messages,data.result)||
                    !['none','saved','unsaved'].includes(data.primary)||typeof data.gaps!=='boolean'||
                    data.fallback!==undefined&&(data.action!=='full'||data.fallback!==true)||
                    data.includeVillages!==undefined&&typeof data.includeVillages!=='boolean'||
                    data.http!==undefined&&!validHttp(data.http))return null;
                return data;
            }catch{return null;}
        }
        function show(data){
            latestReport=data;
            detail.hidden=!data;warning.hidden=true;
            detail.textContent=warning.textContent='';
            if(!data)return;
            const {at,action,stage,result,primary,gaps,http}=data;
            const mode=data.includeVillages===undefined?'':' · Villages '+(data.includeVillages?'on':'off');
            const label=actions[action]+mode+' · '+new Date(at).toLocaleString()+' · ';
            const subject=action==='full'&&!data.fallback?'Ranking':'Statistics';
            const partial=primary==='unsaved'?subject+' not saved. ':
                primary==='saved'&&result!=='saved'?subject+' saved. ':'';
            const problem=!['saved','timeout','blocked','pending','cancelled','storage','stale','staleMap'].includes(result);
            let note=messages[result];
            if(result==='access'&&http)note='The server denied access.';
            if(data===current)note='In progress.';
            if(result==='saved'&&primary==='unsaved')note='Map saved.';
            if(result==='cancelled'&&primary==='saved')note='Map update cancelled.';
            if(result==='storage'&&(primary!=='none'||action==='map'))note='Could not save the map locally.';
            if(http)note=note.replace(/\.$/,'')+' (HTTP '+http+').';
            const fallback=data.fallback?'Ranking incomplete. Quick Refresh · ':'';
            if(data.fallback&&result==='saved')note='Statistics and map saved.';
            const summary=label+fallback+partial+(problem?'Failed during '+stages[stage]+'. ':'')+
                note+(gaps?' Some statistics unavailable.':'');
            detail.textContent=summary;
            // Settings keeps the latest attempt across modes. Don't attach its
            // failed-save banner to another ranking or a later successful save.
            if(primary==='unsaved'&&(savedAt>at||displayedMode!==undefined&&
                data.includeVillages!==undefined&&data.includeVillages!==displayedMode))return;
            if(data!==current&&(data.fallback||result!=='saved'||gaps||primary==='unsaved')){
                warning.textContent=summary;warning.hidden=false;
            }
        }
        function record(data){
            const latest=read();
            if(latest&&latest.at>data.at){show(latest);return;}
            try{
                window.localStorage.setItem(key,JSON.stringify(data));
                // Storage events only reach other documents. A save can settle
                // after this panel closed and another opened on the same page.
                if(closed)window.dispatchEvent(new window.Event(key));
            }catch{/* The panel still shows the outcome. */}
            show(data);
        }
        function finish(error){
            if(!current)return;
            const data=current;
            current=null;
            // Cancellation can race with a local commit. The transaction
            // result decides whether the data was actually saved.
            if(error&&data.result==='cancelled'){record(data);return;}
            if(!error)data.result='saved';
            else{
                const http=error.httpStatus??error.cause?.httpStatus??error.transientResponse?.status;
                if(validHttp(http))data.http=http;
                const message=error.message||'';
                if(error.code==='RATE_LIMITED'||http===429)data.result='limited';
                else if(error.code==='OFFLINE')data.result='offline';
                else if(error.code==='PARTIAL_RANKING')data.result='partial';
                else if(error.code==='STALE_RANKING_SNAPSHOT')data.result='stale';
                else if(error.code==='STALE_MAP_SNAPSHOT')data.result='staleMap';
                else if(data.stage==='saving')data.result='storage';
                else if(error.code==='ACCESS_DENIED')data.result='access';
                else if(error.code==='INCOMPLETE_RANKING'||/incomplete|ranking position|different page position|repeated player/i.test(message))data.result='changed';
                else if(http||['AbortError','TypeError'].includes(error.cause?.name??error.name)||/timed out/i.test(message))data.result='network';
                else if(data.stage==='statistics'||data.stage==='map')data.result='export';
                else data.result=data.stage==='rankings'?'format':'failed';
            }
            record(data);
        }
        function cancel(){
            if(!current)return;
            const data=current;
            data.result='cancelled';
            if(data.stage==='saving')return;
            current=null;record(data);
        }
        function onStorage(event){if(!current&&(event.key===key||event.key===null))show(read());}
        const onReceipt=()=>{if(!current)show(read());};
        window.addEventListener('storage',onStorage);
        window.addEventListener(key,onReceipt);
        show(read());
        return {
            start(action,at){
                current={at,action,stage:action==='full'?'rankings':action==='quick'?'statistics':'map',
                    result:'pending',primary:'none',gaps:false};
                record(current);
            },
            blocked(action,at,error){
                record({at,action,stage:'saving',result:error.preStartTimeout?'timeout':'blocked',primary:'none',gaps:false});
            },
            fallback(){
                if(!current)return;
                current.fallback=true;current.stage='statistics';
                record(current);
            },
            stage(name){if(current)current.stage=name;},
            setSnapshot({includeVillages,saved,loadedAt}){
                displayedMode=includeVillages;
                savedAt=saved?loadedAt:0;
                if(latestReport?.primary==='unsaved')show(latestReport);
            },
            primary(saved,gaps=false,includeVillages){
                if(!current)return;
                const data=current;
                if(!saved)data.includeVillages=includeVillages;
                data.primary=saved?'saved':'unsaved';data.gaps=gaps;data.stage='map';
                if(data.result==='cancelled')current=null;
                record(data);
            },
            updateSave(at,part){
                // Repair only the receipt for this attempt. A separate map
                // download failure, missing statistics or a newer report stands.
                if(!latestReport||latestReport.at!==at||current)return;
                const data={...latestReport};
                if(part==='primary')data.primary='saved';
                else if(part==='stale'){data.primary='none';data.result='stale';}
                else{
                    if(data.action==='quick'||data.fallback)data.primary='saved';
                    data.result=part==='map'?'saved':part;
                }
                record(data);
            },
            finish,cancel,
            close(){
                closed=true;
                window.removeEventListener('storage',onStorage);
                window.removeEventListener(key,onReceipt);
            }
        };
    }
