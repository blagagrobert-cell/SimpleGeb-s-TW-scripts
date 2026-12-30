    // The full roster always supplies names, tribes, records, dates and ranks.
    function overlayScores(full,stats) {
        const byId=new Map(stats.map(row=>[row.id,row]));
        return full.map(row=>{
            const scores=byId.get(row.id),copy={...row};
            for(const key of PLAYER_SNAPSHOT_SCORES)copy[key]=scores?.[key]??null;
            return copy;
        });
    }

    // A statistics date requires at least one actual pair, including a zero.
    function scoreMatcher(rows){
        const byId=new Map(rows.map(row=>[row.id,row]));
        return previous=>previous.some(old=>{
            const row=byId.get(old.id);
            return row&&PLAYER_SNAPSHOT_SCORES.some(key=>validSnapshotScore(row[key])&&validSnapshotScore(old[key]));
        });
    }
    function fullScoreBaseline(model){
        if(!model.statsLoadedAt)return null;
        const baseline=model.statsLoadedAt>model.loadedAt?{rows:model.fullRows,loadedAt:model.loadedAt}:model.previous;
        return baseline&&scoreMatcher(model.rows)(baseline.rows)?baseline:null;
    }

    // Public scores can have a different comparison date from the ranking.
    function scoreChanges(rows,baseline) {
        const result=new Map();
        if(!baseline)return result;
        const byId=new Map(baseline.rows.map(row=>[row.id,row]));
        for(const row of rows){
            const old=byId.get(row.id);
            if(!old)continue;
            const change={};
            for(const key of PLAYER_SNAPSHOT_SCORES){
                if(validSnapshotScore(row[key])&&validSnapshotScore(old[key]))change[key+'Delta']=row[key]-old[key];
            }
            result.set(row.id,change);
        }
        return result;
    }

    // The full timestamps remain available in the comparison details.
    function compactComparisonDate(time) {
        const date=new Date(time);
        return date.toLocaleString(undefined,{
            day:'numeric',month:'short',year:date.getFullYear()===new Date(Date.now()).getFullYear()?undefined:'numeric',
            hour:'2-digit',minute:'2-digit'
        });
    }

    function compareRankingSources(model,records,stats) {
        model.changes=records?compareSnapshots(model.rows,records.rows):null;
        model.scoreChanges=stats===records?model.changes?.players:scoreChanges(model.rows,stats);
        const description=baseline=>baseline?compactComparisonDate(baseline.loadedAt)+
            (baseline.saved===false?' (not saved)':''):'no history';
        model.comparisonText=records===stats||records&&stats&&records.loadedAt===stats.loadedAt
            ?records?'Since '+description(records):'Changes: — · No matching previous snapshot'
            :'Records: '+description(records)+' · Stats: '+description(stats);
        const odKeys=Object.keys(DEFEATED_PATHS);
        const hasOD=list=>list.some(row=>odKeys.some(key=>validSnapshotScore(row[key])));
        model.odHint=!hasOD(model.rows)?'No opponents defeated scores in this snapshot. Use the main Refresh controls to collect available scores. Changes need two recorded values.':
            !stats||!hasOD(stats.rows)?'OD changes appear after two complete snapshots contain scores for the same player and category.':'';
    }

    function formatRemaining(ms) {
        const seconds=Math.max(0,Math.ceil(ms/1000));
        return [Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
    }

    function updateAge(element,label,stamp,now,relative=false) {
        const minutes=Math.floor((now-stamp)/60000);
        const valid=Number.isSafeInteger(stamp)&&stamp>0&&minutes>=0;
        const age=!valid?'—':minutes<1?'just now':minutes<60?minutes+'m':minutes<1440?Math.floor(minutes/60)+'h':Math.floor(minutes/1440)+'d';
        const value=label+' '+age+(relative&&valid&&minutes>=1?' ago':'');
        if(element.textContent!==value)element.textContent=value;
        element.dataset.age=!valid?'unknown':minutes<60?'recent':minutes<1440?'older':'stale';
        if(relative)element.setAttribute('aria-label',value);
        else element.setAttribute('aria-label',label+(valid?' collected '+new Date(stamp).toLocaleString():' unavailable'));
    }

    // Treat notifications as hints only. Read authoritative time and records back
    // from this origin's databases, never install rows from a message.
    function connectRecordsTabs(window,onChange) {
        const name='sg-combined-records:updates:v1';
        let channel,closed=false;
        try{
            channel=new window.BroadcastChannel(name);
            channel.onmessage=event=>{
                if(['gate','map','full','quick','partial','cleanup','cleanup:villages','cleanup:resources'].includes(event.data))onChange(event.data);
            };
        }catch{/* IndexedDB admission also serializes browsers without notifications. */}
        return {
            send(type){
                if(!channel)return;
                try{
                    // A committed write may complete after this panel was removed.
                    const sender=closed?new window.BroadcastChannel(name):channel;
                    try{sender.postMessage(type);}finally{if(closed)sender.close();}
                }catch{/* Best effort only. */}
            },
            close(){closed=true;channel?.close();}
        };
    }

    async function collectPlayerScores(rows,{signal,pace,fetch,url,progress,strict=false}) {
        const result=rows.map(row=>({...row})),unavailable=[];
        let tribeRoster=null;
        const rosterColumn={oda:4,odd:5,ods:6,odTotal:7};
        const labels={points:'Player points',oda:'ODA',odd:'ODD',ods:'ODS',odTotal:'OD total'};
        if(rows.length)for(const field of PLAYER_SNAPSHOT_SCORES){
            progress(labels[field]);
            await pace();
            aborted(signal);
            const path=field==='points'?'/map/player.txt':DEFEATED_PATHS[field];
            const request={field,url:new URL(path,url).href,fetch,signal,pace};
            let scores;
            try{
                if(field==='points'){
                    ({points:scores,tribeRoster}=await loadMapExport(request,path,text=>parsePlayerExport(text,true)));
                }else scores=await loadDefeated(request);
            }catch(error){
                if(signal.aborted||stopsCollection(error))throw error;
                if(strict)throw new Error(labels[field]+' unavailable. '+error.message,{cause:error});
                unavailable.push(labels[field]+' unavailable.');
            }
            aborted(signal);
            for(const row of result)row[field]=scores?.get(row.id)??null;
            if(tribeRoster&&scores&&field!=='points'){
                for(const member of tribeRoster)member[rosterColumn[field]]=scores.get(member[0])??null;
            }
        }
        return {rows:result,unavailable,tribeRoster};
    }
