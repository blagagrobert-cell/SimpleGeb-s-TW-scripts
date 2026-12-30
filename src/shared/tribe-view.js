    // The exported roster and the resource leaderboard are different populations.
    // Older builds saved only contributors. Never mix those two bases in a delta.
    function tribeReport(base,model,current,previous){
        const reference=model.tribeReference,listed=!current;
        if(listed){
            const limited=rows=>rows.map(row=>[row.id,row.tribe?.id||'0',null,...PLAYER_SNAPSHOT_SCORES.map(key=>row[key]??null)]);
            current={loadedAt:model.statsLoadedAt||model.loadedAt,roster:limited(model.rows)};
            previous=null;
            // A legacy Quick number has no second observation of membership.
            if(reference?.rows&&!(model.statsLoadedAt>model.loadedAt)){
                const rows=reference.scores?overlayScores(reference.rows,reference.scores):reference.rows;
                previous={loadedAt:reference.loadedAt,roster:limited(rows)};
            }
        }
        const names=new Map(),players=new Map();
        for(const rows of [model.previous?.rows,model.rows]){
            if(!rows)continue;
            for(const row of rows){
                if(row.tribe)names.set(row.tribe.id,row.tribe.name);
                players.set(row.id,row.name);
            }
        }
        const rows=[];
        for(const [id,summary] of tribePerformances(current,previous)){
            const {members,metrics}=summary;
            const row={id,name:names.get(id)||'Tribe #'+id,href:gameURL(base,{screen:'info_ally',id}),
                members,summary,stable:metrics.points.stable,average:metrics.points.average};
            for(const [key,metric] of Object.entries(metrics)){
                row[key]=metric.count===members?metric.current:null;
            }
            rows.push(row);
        }
        rows.sort((a,b)=>(b.points??-1)-(a.points??-1)||numericIDs.compare(a.id,b.id));
        rows.forEach((row,i)=>{
            row.rank=row.points==null?null:i&&row.points===rows[i-1].points?rows[i-1].rank:i+1;
        });
        return {rows,listed,players,loadedAt:current.loadedAt,previousAt:previous?.loadedAt,
            unaffiliated:current.roster.filter(row=>row[1]==='0').length};
    }

    function createTribeView(window,add,{parent,before,cache,base,profile,changeView,redraw}){
        const strip=add('div',undefined,parent);strip.dataset.role='tribe-view';strip.hidden=true;
        before.before(strip);
        const tabs=add('div',undefined,strip);tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Tribe table');
        const choices=['Records','Performance'].map((text,index)=>{
            const button=add('button',text,tabs);button.type='button';button.className='';
            button.dataset.action='tribe-'+text.toLowerCase();
            button.onclick=()=>{
                if(selected===index)return;
                if(loaded?.failed||loaded?.readFailed)invalidate();
                selected=index;changeView();
            };
            return button;
        });
        const status=add('span',undefined,strip);status.dataset.role='tribe-status';status.setAttribute('role','status');
        const help=add('details',undefined,strip);
        add('summary','How to read',help);
        add('p','Rank uses total points. The change below Points includes joins and exits. Points Δ (stayed) counts only players in the tribe at both readings. Avg growth divides that change by the number of these players with both scores.',help);
        add('p','Select the arrow beside a tag for details. A fraction shows how many members have scores. Incomplete totals are excluded from sorting and comparisons. A dash means unavailable. Villages are owned positions, including transfers through membership changes. They do not prove conquests.',help);
        let selected=0,expanded,loaded;
        const format=new Intl.NumberFormat(undefined,{maximumFractionDigits:2});
        const number=value=>value==null?'—':format.format(value);
        const signed=value=>(value>0?'+':'')+number(value);
        function amount(node,value){
            node.textContent=signed(value);
            node.dataset.sign=value>0?'gain':value<0?'loss':'';
        }
        function close(focus=false){
            if(!expanded)return;
            expanded.tr.remove();
            expanded.button.setAttribute('aria-expanded','false');
            expanded.button.removeAttribute('aria-controls');
            if(focus)expanded.button.focus({preventScroll:true});
            expanded=null;
        }
        function invalidate(){
            loaded?.controller.abort();loaded=null;
        }
        function update(model,active,period){
            close();
            strip.hidden=!active||!model?.complete;
            if(loaded&&(loaded.model!==model||loaded.period!==period||loaded.snapshot!==model?.tribeSnapshot))invalidate();
            if(strip.hidden){
                if(loaded?.failed||loaded?.readFailed)invalidate();
                return null;
            }
            choices.forEach((button,i)=>button.setAttribute('aria-pressed',String(selected===i)));
            help.hidden=!selected;
            if(!selected){
                status.textContent='Personal records from listed players. Dates may differ.';
                return null;
            }
            if(model.comparisonText==='Reading history…'){
                status.textContent='Reading comparison dates…';
                return {loading:true};
            }
            if(!loaded){
                const controller=new window.AbortController();
                const state=loaded={model,period,controller,snapshot:model.tribeSnapshot};
                const loadedAt=model.statsLoadedAt||model.loadedAt,reference=model.tribeReference;
                async function fetchReport(){
                    let saved;
                    try{
                        saved=await cache.readTribeHistory?.(base,{loadedAt,previousAt:reference?.loadedAt,
                            includeVillages:model.includeVillages,signal:controller.signal});
                    }catch{state.readFailed=true;}
                    if(controller.signal.aborted)return;
                    state.report=tribeReport(base,model,state.snapshot||saved?.current,reference?.tribeSnapshot||saved?.previous);
                    if(!strip.hidden&&selected)redraw();
                }
                fetchReport().catch(()=>{
                    if(controller.signal.aborted)return;
                    state.failed=true;
                    if(!strip.hidden&&selected)status.textContent='Tribe performance unavailable. Reopen to retry.';
                });
            }
            if(!loaded.report){
                status.textContent=loaded.failed?'Tribe performance unavailable. Reopen to retry.':'Reading local tribe history…';
                return {loading:true};
            }
            const result=loaded.report;
            const scope=result.listed?'Listed players only · Full roster unavailable':'Public roster';
            status.textContent=(model.tribeMapUnsaved?'Village history not saved · ':'')+(loaded.readFailed?'Saved tribe data unavailable · ':'')+scope+' · '+new Date(result.loadedAt).toLocaleString()+
                (result.previousAt?'':' · No matching earlier roster');
            return result;
        }
        const headers=[['rank','Rank'],['name','Tribe'],['members','Members'],['owned','Villages'],['points','Points'],
            ['stable','Points Δ (stayed)'],['average','Avg growth'],['oda','ODA'],['odd','ODD'],['ods','ODS'],['odTotal','OD total']];
        function breakdown(button,row){
            const same=expanded?.button===button;
            close();
            if(same||!button.isConnected||!loaded?.report)return;
            const parent=button.closest('tr'),tr=window.document.createElement('tr');
            tr.dataset.role='tribe-breakdown';tr.id='sg-tribe-breakdown';
            const td=add('td',undefined,tr);td.colSpan=Array.from(parent.cells).filter(cell=>!cell.hidden).length;
            const title=add('div',undefined,td);title.className='sg-breakdown-heading';
            add('strong',row.name+' · Member changes',title);
            const dismiss=add('button','Close',title);dismiss.type='button';dismiss.onclick=()=>close(true);
            const {joined,left,stayed,territory,metrics,priorMembers}=row.summary;
            if(stayed){
                const movement=add('div',undefined,td);movement.className='sg-movement';
                for(const [label,ids] of [['Joined',joined],['Left',left]]){
                    const group=add('div',undefined,movement);
                    group.dataset.role='tribe-'+label.toLowerCase();
                    const caption=loaded.report.listed?(label==='Joined'?'New listings':'No longer listed'):label;
                    add('strong',caption+' '+number(ids.length),group);
                    for(const id of ids){
                        const link=add('a',loaded.report.players.get(id)||'Player #'+id,group);
                        link.href=gameURL(profile(),{screen:'info_player',id});
                    }
                }
                const places=territory?number(territory.gained)+' villages gained, '+number(territory.lost)+' lost':
                    'Village gains and losses need two matching maps.';
                add('div',loaded.report.listed?'Only changes to the list of contributors are known.':
                    number(stayed.length)+' stayed · '+number(priorMembers)+' members previously · '+places,td);
            }else add('div','A comparable earlier roster is needed for membership and village changes.',td);
            const grid=add('div',undefined,td);grid.className='sg-tribe-metrics';
            for(const [key,label] of [['points','Points'],['owned','Villages'],['oda','ODA'],['odd','ODD'],['ods','ODS'],['odTotal','OD total']]){
                const metric=metrics[key];
                const line=add('div',undefined,grid);line.dataset.metric=key;
                add('strong',label,line);
                const sum=(value,count,total)=>number(value)+(total&&count&&count<total?' ('+count+'/'+total+')':'');
                for(const [label,text] of [['Previous',sum(metric.previous,metric.priorCount,priorMembers)],
                    ['Current',sum(metric.current,metric.count,row.members)],['Change',signed(metric.delta)],
                    ['Same members',signed(metric.stable)],['Avg growth',signed(metric.average)],['Compared',number(metric.paired)]]){
                    const cell=add('span',undefined,line);add('small',label,cell);
                    const value=add('span',text,cell);
                    if(text.startsWith('+'))value.dataset.sign='gain';
                    if(text.startsWith('-'))value.dataset.sign='loss';
                }
            }
            add('div','Same members and Avg growth use only members with both readings. Fractions show score coverage.',td);
            tr.onkeydown=event=>{if(event.key==='Escape'){event.stopPropagation();close(true);}};
            parent.after(tr);expanded={tr,button};
            button.setAttribute('aria-expanded','true');button.setAttribute('aria-controls',tr.id);
        }
        function draw(tr,nameCell,row){
            const {joined,left,territory,metrics}=row.summary;
            const button=add('button',undefined,nameCell);button.type='button';button.className='';
            button.dataset.action='tribe-breakdown';button.setAttribute('aria-expanded','false');
            button.setAttribute('aria-label','Member and score details for '+row.name);
            button.title='Member and score details';button.onclick=()=>breakdown(button,row);
            const pair=(cell,gained,lost)=>{
                const line=add('small',undefined,cell);
                if(!gained&&!lost){line.textContent='0';return;}
                if(gained)add('span','+'+number(gained),line).dataset.sign='gain';
                if(lost)add('span',(gained?'  ':'')+'−'+number(lost),line).dataset.sign='loss';
            };
            for(const [key] of headers.slice(2)){
                const cell=add('td',undefined,tr);cell.dataset.role='tribe-'+key;
                if(key==='members'){
                    cell.textContent=number(row.members);
                    if(joined)pair(cell,joined.length,left.length);
                }else if(key==='stable'||key==='average'){
                    amount(cell,row[key]);
                }else{
                    const metric=metrics[key];
                    cell.textContent=(metric.current!=null&&metric.count<row.members?'≥ ':'')+number(metric.current);
                    if(metric.count&&metric.count<row.members){
                        add('small',number(metric.count)+' / '+number(row.members),cell);
                    }else if(key==='owned'&&territory)pair(cell,territory.gained,territory.lost);
                    else if(metric.delta!=null)amount(add('small',undefined,cell),metric.delta);
                }
            }
        }
        return {headers,update,draw,close,invalidate,active:()=>!strip.hidden&&selected===1};
    }
