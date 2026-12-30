    // The ordering uses the same deltas as the ranking, even when the most
    // recent statistics were collected separately from the resource records.
    function byBiggestGains(rows,model,key){
        const changes=PLAYER_SNAPSHOT_SCORES.includes(key)?model.scoreChanges:model.changes?.players;
        const values=rows.map(row=>{
            const delta=changes?.get(row.id)?.[key+'Delta'];
            return {row,value:Number.isSafeInteger(delta)?delta:null};
        });
        values.sort((a,b)=>a.value===b.value?0:a.value===null?1:b.value===null?-1:b.value-a.value);
        return {rows:values.map(item=>item.row),count:values.filter(item=>item.value!==null).length};
    }

    function createPlayerTools(window,add,{parent,comparisonMeta,cache,base,world,selection,checkContext,redraw,favoritesChanged,toggleFavorites,refit}){
        const block=add('div',undefined,parent);block.dataset.role='player-tools';block.hidden=true;
        comparisonMeta.before(block);
        const bar=add('div',undefined,block);bar.dataset.role='player-toolbar';
        const label=add('label','Biggest gains ',bar);
        const gains=add('select',undefined,label);gains.dataset.field='gains';
        for(const [key,text] of [['','Off'],['points','Points'],['oda','ODA'],['odd','ODD'],['ods','ODS'],['odTotal','OD total'],
            ['total','Combined record'],['loot','Plundered record'],['scavenge','Scavenged record'],['villages','Villages plundered']]){
            add('option',text,gains).value=key;
        }
        gains.onchange=redraw;
        const status=add('span',undefined,comparisonMeta);status.dataset.role='gains-status';status.setAttribute('role','status');
        const favoriteInfo=action(bar,'toggle-favorites',undefined,()=>{
            if(checkContext())toggleFavorites();
        });
        favoriteInfo.className='';favoriteInfo.dataset.role='favorites-info';
        function action(parent,key,text,run){
            const button=add('button',text,parent);button.type='button';button.dataset.action=key;button.onclick=run;
            return button;
        }
        const compare=action(bar,'compare-players','Compare players',()=>{
            if(!checkContext())return;
            selecting=!selecting;
            if(!selecting){chosen.clear();hideGraph();}
            updateControls();refit();
        });
        const tray=add('div',undefined,block);tray.dataset.role='compare-selection';tray.hidden=true;
        const counter=add('strong',undefined,tray);counter.setAttribute('aria-live','polite');
        const chips=add('div',undefined,tray);chips.dataset.role='compare-chips';
        const me=String(window.game_data?.player?.id??'');
        const addMe=action(tray,'compare-self','Add me',()=>selectPlayer(me,true));
        const clear=action(tray,'clear-comparison','Clear',()=>{chosen.clear();hideGraph();updateControls();});
        const show=action(tray,'show-comparison','Show graph',()=>{
            if(!checkContext())return;
            if(graph.hidden)loadGraph();else hideGraph();
        });
        const graph=add('div',undefined,block);graph.dataset.role='player-comparison-body';graph.hidden=true;
        graph.id='sg-player-comparison';show.setAttribute('aria-controls',graph.id);
        const chosen=new Set();
        let selecting=false,controller,model,expired=false,roster=new Map(),stars=new Set();
        const favorites=createFavorites(window,world,()=>{
            if(!expired&&checkContext())syncFavorites();
        });
        function syncFavorites(){
            stars=new Set(favorites.ids());
            updateFavoriteInfo();
            syncRows(parent);
            favoritesChanged();
        }
        function updateFavoriteInfo(){
            favoriteInfo.textContent=stars.size+' favorite'+(stars.size===1?'':'s')+
                (favorites.memoryOnly()?' · this panel only':'');
        }
        function hideGraph(){
            controller?.abort();controller=null;
            graph.hidden=true;graph.replaceChildren();
            show.setAttribute('aria-expanded','false');show.textContent='Show graph';
        }
        async function loadGraph(){
            hideGraph();
            if(chosen.size<2||block.hidden||!selecting)return;
            const source=model,ids=[...chosen],rows=ids.map(id=>roster.get(id));
            const run=new window.AbortController();controller=run;
            show.textContent='Hide graph';show.setAttribute('aria-expanded','true');
            graph.hidden=false;graph.textContent='Reading saved player history…';
            try{
                const histories=await cache.readPlayersHistory(base,{ids,includeVillages:source.includeVillages,
                    fullLoadedAt:source.loadedAt,statsLoadedAt:source.statsLoadedAt,currentRows:source.rows,signal:run.signal});
                if(run.signal.aborted||!graph.isConnected||source!==model||!checkContext())return;
                graph.replaceChildren();
                renderPlayerComparison(window,graph,{rows,model:source,histories,selection,signal:run.signal});
            }catch{
                if(run.signal.aborted||!graph.isConnected)return;
                graph.textContent='Could not read saved history. ';
                action(graph,'retry-comparison','Retry',()=>{if(checkContext())loadGraph();});
            }
        }
        function selectPlayer(id,checked){
            if(!checkContext()||!roster.has(id))return;
            if(!checked)chosen.delete(id);
            else if(chosen.size<5)chosen.add(id);
            const open=!graph.hidden;
            updateControls();
            if(open)loadGraph();
        }
        function syncRows(root){
            for(const button of root.querySelectorAll('[data-action="favorite"]')){
                const active=stars.has(button.dataset.id);
                button.setAttribute('aria-pressed',String(active));
            }
            for(const input of root.querySelectorAll('[data-field="compare-player"]')){
                input.hidden=!selecting;
                input.parentElement.classList.toggle('sg-comparing',selecting);
                input.checked=chosen.has(input.dataset.id);
                input.disabled=!input.checked&&chosen.size>=5;
            }
        }
        function updateControls(){
            compare.textContent=selecting?'Exit comparison':'Compare players';
            compare.setAttribute('aria-expanded',String(selecting));
            tray.hidden=!selecting;
            counter.textContent=chosen.size+'/5';
            chips.replaceChildren();
            if(!chosen.size)chips.textContent='Select 2–5 players in the Rank column, across pages or views.';
            for(const id of chosen){
                const name=roster.get(id).name;
                const chip=action(chips,'remove-player',name+' ×',()=>selectPlayer(id,false));
                chip.setAttribute('aria-label','Remove '+name+' from comparison');
            }
            addMe.hidden=!roster.has(me)||chosen.has(me);
            addMe.disabled=chosen.size>=5;
            clear.hidden=!chosen.size;show.disabled=chosen.size<2;
            show.setAttribute('aria-expanded',String(!graph.hidden));
            syncRows(parent);
        }
        function attach(rankCell,row){
            if(expired)return;
            rankCell.classList.add('sg-player-rank');
            const button=action(rankCell,'favorite',undefined,()=>{
                if(!checkContext())return;
                favorites.toggle(row.id);
                syncFavorites();
            });
            button.className='';button.dataset.id=row.id;
            button.setAttribute('aria-label','Favorite '+row.name);
            button.title='Toggle favorite for '+row.name;
            const input=add('input',undefined,rankCell);
            input.type='checkbox';input.dataset.field='compare-player';input.dataset.id=row.id;
            input.setAttribute('aria-label','Compare '+row.name);
            input.onchange=()=>selectPlayer(row.id,input.checked);
        }
        function update(source,view,identityExpired){
            if(identityExpired&&!expired)dispose();
            const changed=source!==model;
            const wasOpen=!graph.hidden,wasHidden=block.hidden;
            const complete=!expired&&source?.complete===true;
            block.hidden=!complete||view==='tribes';
            if(changed){
                model=source;
                // Only a complete roster can establish that a selected player left.
                if(complete){
                    roster=new Map(source.rows.map(row=>[row.id,row]));
                    for(const id of chosen)if(!roster.has(id))chosen.delete(id);
                }
            }
            // Favorites also filters partial rows when the toolbar is hidden.
            if(!expired&&(view==='favorites'||!block.hidden))stars=new Set(favorites.ids());
            if(block.hidden){status.textContent='';if(wasOpen)hideGraph();return;}
            const villages=gains.querySelector('[value="villages"]');
            villages.disabled=!model.includeVillages;
            if(villages.disabled&&gains.value==='villages')gains.value='';
            if(!gains.value)status.textContent='';
            updateFavoriteInfo();
            favoriteInfo.setAttribute('aria-pressed',String(view==='favorites'));
            favoriteInfo.setAttribute('aria-label',view==='favorites'?'Show all players':'Show favorites');
            if(changed||wasHidden)updateControls();
            if(wasOpen&&changed)loadGraph();
        }
        function order(rows,state,columns){
            if(block.hidden||!gains.value)return columns.apply(rows,state);
            const result=byBiggestGains(columns.filterRows(rows,state.filters),model,gains.value);
            status.textContent=model.comparisonText==='Reading history…'?'Reading history…':
                !result.rows.length?'':!result.count?'No comparable scores for this period.':
                result.count.toLocaleString()+' compared · highest change first';
            return result.rows;
        }
        function dispose(){
            expired=true;favorites.dispose();stars.clear();chosen.clear();roster.clear();
            selecting=false;chips.replaceChildren();favoriteInfo.textContent='';block.hidden=true;hideGraph();
        }
        return {attach,syncRows,update,order,dispose,filter:rows=>rows.filter(row=>stars.has(row.id)),
            gain:()=>block.hidden?'':gains.value,resetGain:()=>{gains.value='';}};
    }
