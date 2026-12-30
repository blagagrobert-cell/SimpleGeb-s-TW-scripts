    // The local summary never initiates a game request. Inspect stored history
    // only when the user expands Record information or Settings.
    function createDiagnostics(add,recordInfo,settings,readSummary) {
        const coverage=add('div',undefined,recordInfo);
        coverage.dataset.role='coverage';
        const periods=add('div',undefined,recordInfo);
        periods.dataset.role='periods';
        recordInfo.firstElementChild.after(coverage,periods);
        const storage=add('div',undefined,settings);
        storage.dataset.role='local-storage';
        const usage=add('span',undefined,storage);
        const clear=add('button','Clear older history',storage);
        clear.dataset.action='clear-history';clear.type='button';
        const feedback=add('span',undefined,storage);
        feedback.setAttribute('role','status');
        const date=time=>time?new Date(time).toLocaleString():'Unavailable';
        const bytes=value=>value<1024?value+' B':value<1048576?(value/1024).toFixed(1)+' KiB':(value/1048576).toFixed(1)+' MiB';
        let current,details,pending,locked=true;
        const updateButton=()=>{
            const matches=details?.storedAt&&(current.saved?details.storedAt===current.loadedAt:details.storedAt<current.loadedAt);
            clear.disabled=locked||!matches||details.count<=details.retained;
        };
        function display(data){
            const mode=current.includeVillages?'on':'off';
            const samples=data.count.toLocaleString()+(data.count===1?' reading':' readings');
            usage.textContent='Villages '+mode+' · '+samples+' · about '+bytes(data.bytes)+' of ranking data';
            if(data.oldestAt)usage.textContent+=' · since '+date(data.oldestAt);
            if(!current.saved)usage.textContent+=' · Current result is unsaved. Latest saved ranking: '+date(data.storedAt)+'.';
            periods.replaceChildren();
            const line=(name,records,stats,strong=false)=>{
                for(const text of [name,records,stats])add(strong?'strong':'span',text,periods);
            };
            line('Comparison','Records since','Statistics since',true);
            const previous=current.previous?.loadedAt;
            line('Last full',date(previous),date(current.fullScoreBaseline?.loadedAt));
            for(const days of [1,7,30]){
                const pair=data.periods[days];
                line(days===1?'24 hours':days+' days',date(pair.records),date(pair.stats));
            }
            updateButton();
        }
        function inspect(){
            if(!current?.complete||pending||details||(!recordInfo.open&&!settings.open))return;
            const source=current;
            pending=Promise.resolve().then(()=>readSummary(source)).then(data=>{
                if(source!==current)return;
                details=data;display(data);
            }).catch(()=>{
                if(source!==current)return;
                usage.textContent=periods.textContent='Saved history details unavailable.';
            }).finally(()=>{if(source===current)pending=null;});
        }
        recordInfo.addEventListener('toggle',inspect);
        settings.addEventListener('toggle',inspect);
        function show(model){
            if(current===model)return;
            current=model;details=null;pending=null;
            coverage.replaceChildren();feedback.textContent='';
            coverage.hidden=periods.hidden=!model?.complete;
            if(model?.complete){
                const names={points:'Points',oda:'ODA',odd:'ODD',ods:'ODS',odTotal:'OD total'};
                add('strong','Coverage',coverage);
                for(const key of PLAYER_SNAPSHOT_SCORES){
                    const count=model.coverage[key];
                    const item=add('span',names[key]+' '+count.toLocaleString()+' / '+model.rows.length.toLocaleString(),coverage);
                    if(count<model.rows.length)item.dataset.partial='true';
                }
            }
            usage.textContent=periods.textContent=model?.complete?'Reading local history…':'No saved ranking for this view.';
            updateButton();inspect();
        }
        function setLocked(value){locked=value;updateButton();}
        return {show,setLocked,clear,feedback,get storedAt(){return details?.storedAt;}};
    }

    function confirmCollection(window,action,includeVillages) {
        const scope={
            full:'Full Refresh rebuilds player and tribe rankings, '+(includeVillages?'including village records, ':'excluding village records, ')+'and updates statistics, tribe performance and the map. If the ranking is incomplete, Quick Refresh can update the saved player list’s statistics and map within this same collection.',
            quick:'Quick Refresh reads six public files for points, OD, tribe performance and the map. The resource ranking and its tribe assignments stay unchanged.',
            map:'Refresh continents updates village positions, distances and continent membership only. Rankings and scores stay unchanged.'
        };
        return window.confirm(scope[action]+'\n\nThis uses the one world refresh available for the next hour, even if it fails or you cancel after starting. Continue?');
    }
