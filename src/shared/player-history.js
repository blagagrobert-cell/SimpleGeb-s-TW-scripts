    // The expansion lives inside the responsive ranking table. Give its nested
    // summary independent table semantics even when the parent stacks its rows.
    function renderPlayerHistory(window,container,{row,model,samples,selection={}}) {
        const document=window.document,day=86400000;
        const add=(parent,tag,text,role)=>{
            const element=document.createElement(tag);
            if(text!==undefined)element.textContent=text;
            if(role)element.dataset.role=role;
            parent.append(element);
            return element;
        };
        const scope='#sg-combined-records div[data-role="player-history-body"]';
        add(container,'style',`
${scope} { container:player-details / inline-size; min-width:0; color:#37230f; font:normal 12px/1.35 Verdana,Arial,sans-serif; text-align:left; font-variant-numeric:tabular-nums; }
${scope} .sg-history-grid { display:grid; grid-template-columns:minmax(0,1.12fr) minmax(0,1fr); gap:12px; }
${scope} .sg-history-grid > div { min-width:0; }
${scope} .sg-history-scroll { overflow-x:auto; }
${scope} table { width:100%; table-layout:auto; border-collapse:collapse; border-spacing:0; margin:0; font:inherit; color:inherit; background:#fff6e2; }
${scope} table thead { display:table-header-group; }
${scope} table tbody { display:table-row-group; }
${scope} table tr { display:table-row; border-bottom:1px solid #bb945d70; background:none; }
${scope} table :is(td,th):nth-child(n) { display:table-cell; padding:3px 5px; background:none; text-align:right; position:static; height:auto; line-height:1.32; white-space:nowrap !important; color:inherit; }
${scope} table :is(td,th):first-child { text-align:left; }
${scope} table td::before { display:none; }
${scope} table thead tr { background:#eac887; color:#573412; }
${scope} table th button { background:none; border:0; font:inherit; font-weight:bold; padding:0; color:inherit; text-decoration:underline dotted; text-underline-offset:2px; cursor:pointer; }
${scope} table th button[aria-pressed=true] { text-decoration:underline solid 2px; }
${scope} table tbody th:first-child { font-weight:normal; white-space:normal !important; min-width:5.7em; }
${scope} table tbody tr:nth-child(even) { background:#f7e9c9; }
${scope} table tr[data-selected] { background:#e5e9c9; box-shadow:inset 3px 0 #4e7141; }
${scope} table td[data-days="0"] { font-weight:bold; }
${scope} table td[data-sign="gain"] { color:#236124; }
${scope} table td[data-sign="loss"] { color:#982d21; }
${scope} table tbody td { cursor:help; }
${scope} [data-role=history-baseline] { display:grid; grid-template-columns:max-content 1fr; gap:0 10px; align-items:center; margin-top:5px; font-size:94%; color:#704824; }
${scope} [data-role=history-baseline] strong { grid-row:span 2; }
${scope} .sg-history-plot { display:flex; flex-direction:column; gap:6px; background:#fff8e9; border:1px solid #bb945d99; padding:8px; }
${scope} .sg-history-controls { display:flex; gap:5px; }
${scope} select[data-field=history-metric] { flex:1; min-width:0; font-weight:bold; }
${scope} .sg-history-graphic { display:grid; place-items:center; flex:1; color:#704824; min-height:10em; }
${scope} svg[data-role=history-chart] { display:block; width:100%; max-width:475px; height:auto; cursor:crosshair; touch-action:pan-y; }
${scope} [data-role=history-reading] { display:flex; flex-wrap:wrap; align-items:baseline; gap:2px 8px; justify-content:space-between; border-top:1px solid #bb945d88; padding-top:5px; }
${scope} [data-role=history-reading] strong { color:#325b35; font-size:1.15em; }
${scope} .sg-history-hint { color:#704824; font-size:92%; }
@container player-details (max-width:725px) {
    ${scope} .sg-history-grid { grid-template-columns:minmax(0,1fr); gap:8px; }
    ${scope} table :is(td,th):nth-child(n) { padding:3px; font-size:11px; }
}
`);
        const metrics=[
            ['points','Points'],['oda','ODA'],['odd','ODD'],['ods','ODS'],['odTotal','OD total'],
            ['total','Combined total'],['loot','Plundered'],['scavenge','Scavenged'],
            ...(model.includeVillages?[['villages','Villages plundered']]:[]),['rank','World rank']
        ];
        const periods=[[1,'24h'],[7,'7d'],[30,'30d']];
        const date=at=>new Date(at).toLocaleString();
        const statistic=key=>PLAYER_SNAPSHOT_SCORES.includes(key);
        const sourceTime=key=>statistic(key)?model.statsLoadedAt:model.loadedAt;
        const field=(record,key)=>validSnapshotScore(record?.[key])&&(key!=='rank'||record[key]>0)?record[key]:null;
        const grid=add(container,'div');grid.className='sg-history-grid';
        const summary=add(grid,'div'),scroll=add(summary,'div');scroll.className='sg-history-scroll';
        const table=add(scroll,'table',undefined,'player-history-overview');
        table.setAttribute('aria-label','Current values and changes from earlier readings');
        const head=add(add(table,'thead'),'tr'),body=add(table,'tbody');
        add(head,'th','Metric').scope='col';
        const evidence=add(summary,'div',undefined,'history-baseline');
        // Select a single date per source and period, as in cache.readHistory.
        // Never silently move a missing player or category to an older date.
        function baseline(time,days,stats){
            if(!time)return null;
            const target=time-days*day;
            return samples.findLast(sample=>sample.valid!==false&&sample.loadedAt<=target&&sample.loadedAt>=target-day&&
                (stats?sample.comparableStats:sample.full));
        }
        const when=source=>source?date(source.loadedAt):'No matching reading';
        const columns=[[0,'Current'],...periods].map(([days,label])=>{
            const header=add(head,'th');header.scope='col';header.dataset.days=String(days);
            const button=add(header,'button',label);button.type='button';
            const records=days?baseline(model.loadedAt,days,false):model.loadedAt&&{loadedAt:model.loadedAt};
            const stats=days?baseline(model.statsLoadedAt,days,true):model.statsLoadedAt&&{loadedAt:model.statsLoadedAt};
            button.setAttribute('aria-label',label+' · Statistics '+when(stats)+' · Records '+when(records));
            return {button,label,days,records,stats};
        });
        let shown;
        function showDates(column){
            if(column===shown)return;
            shown=column;
            for(const item of columns)item.button.setAttribute('aria-pressed',String(item===column));
            evidence.replaceChildren();
            add(evidence,'strong',column.label);
            add(evidence,'span','Statistics · '+when(column.stats));
            add(evidence,'span','Records · '+when(column.records));
        }
        const rows=new Map();
        for(const [key,label] of metrics){
            const tr=add(body,'tr');tr.dataset.metric=key;rows.set(key,tr);
            add(tr,'th',label).scope='row';
            const current=field(row,key);
            for(const {days,records,stats} of columns){
                const prior=field(statistic(key)?stats:records,key);
                let text=current===null?'—':current.toLocaleString(),delta;
                if(days){
                    text='—';
                    if(current!==null&&prior!==null){
                        delta=key==='rank'?prior-current:current-prior;
                        text=key==='rank'?(delta===0?'=':(delta>0?'↑':'↓')+Math.abs(delta).toLocaleString()):
                            (delta>0?'+':'')+delta.toLocaleString();
                    }
                }
                const cell=add(tr,'td',text);cell.dataset.days=String(days);
                if(delta)cell.dataset.sign=delta>0?'gain':'loss';
            }
        }
        function inspectDates(event){
            const cell=event.target.closest('td[data-days], th[data-days]');
            if(cell)showDates(columns[cell.cellIndex-1]);
        }
        for(const type of ['pointerover','focusin','click'])table.addEventListener(type,inspectDates);

        const plot=add(grid,'div');plot.className='sg-history-plot';
        const controls=add(plot,'div');controls.className='sg-history-controls';
        function select(name,label,options,initial){
            const input=add(controls,'select');input.dataset.field='history-'+name;input.setAttribute('aria-label',label);
            for(const [key,title] of options)add(input,'option',title).value=String(key);
            // Villages can be disabled for the current snapshot. Use the
            // default temporarily without discarding the user's last choice.
            input.value=selection[name]??initial;
            if(input.selectedIndex<0)input.value=initial;
            input.addEventListener('change',()=>{
                selection[name]=input.value;
                draw();
            });
            return input;
        }
        const metric=select('metric','Chart metric',metrics,'points');
        const range=select('range','Chart range',[[1,'24 hours'],[7,'7 days'],[30,'30 days']],'1');
        const graphic=add(plot,'div');graphic.className='sg-history-graphic';
        const reading=add(plot,'div',undefined,'history-reading');
        const hint=add(plot,'div');hint.className='sg-history-hint';
        function svgElement(parent,tag,attributes,text){
            const element=document.createElementNS('http://www.w3.org/2000/svg',tag);
            for(const [key,value] of Object.entries(attributes))element.setAttribute(key,String(value));
            if(text!==undefined)element.textContent=text;
            parent.append(element);
            return element;
        }
        function draw(){
            const key=metric.value,label=metric.selectedOptions[0].textContent;
            showDates(columns.find(column=>column.days===Number(range.value)));
            for(const [name,tr] of rows)tr.toggleAttribute('data-selected',name===key);
            graphic.replaceChildren();reading.replaceChildren();hint.textContent='';
            const at=sourceTime(key),end=at||model.loadedAt,cutoff=end-Number(range.value)*day;
            const points=[];
            let gap=true,earlier=false;
            const observe=(time,value,full,saved)=>{
                if(value===null){gap=true;return;}
                points.push({time,value,full,saved,gap});gap=false;
            };
            for(const sample of samples){
                if(sample.loadedAt>=end||(!statistic(key)&&!sample.full))continue;
                const value=sample.valid===false?null:field(sample,key);
                if(sample.loadedAt<cutoff){
                    if(value!==null)earlier=true;
                    continue;
                }
                observe(sample.loadedAt,value,sample.full,true);
            }
            // The displayed value is authoritative at its own timestamp, including
            // an unsaved full ranking. Quick reads never create new record points.
            if(at)observe(at,field(row,key),at===model.loadedAt,model.saved);
            reading.hidden=!points.length;
            if(!points.length){
                add(graphic,'span','No '+label+' readings in this period.');
                hint.textContent='Try a different metric or time range.';
                return;
            }
            const values=points.map(point=>point.value),min=Math.min(...values),max=Math.max(...values);
            const high=key==='rank'?min:max,low=key==='rank'?max:min;
            const width=360,left=10+Math.max(3,high.toLocaleString().length,low.toLocaleString().length)*7,right=350;
            const top=12,bottom=141;
            const svg=svgElement(graphic,'svg',{viewBox:'0 0 '+width+' 169','data-role':'history-chart',
                role:points.length>1?'slider':'img',tabindex:0,'aria-label':label+' history'});
            const line=(x1,y1,x2,y2,stroke)=>svgElement(svg,'line',{x1,y1,x2,y2,stroke});
            const text=(x,y,anchor,label)=>svgElement(svg,'text',{x,y,fill:'#704824','text-anchor':anchor,'font-size':11},label);
            const value=add(reading,'strong'),details=add(reading,'span');
            function describe(point){
                value.textContent=point.value.toLocaleString();
                details.textContent=date(point.time)+' · '+(!point.saved?'Unsaved':point.full?'Full':'Quick');
                return label+' '+value.textContent+' · '+details.textContent;
            }
            // A single observation has no time span or change to plot. Keep
            // just the measured value, without a line, cursor or invented zero.
            if(points.length===1){
                const first=points[0],title=earlier?'Only reading in range':'Starting point';
                svg.setAttribute('aria-label',title+' · '+describe(first));
                svg.style.cursor='default';
                svgElement(svg,'circle',{cx:20,cy:84,r:5,fill:'#487341','data-at':first.time,'data-index':0});
                const caption=text(36,78,'start',title);
                caption.setAttribute('font-weight','bold');
                const amount=text(36,98,'start',label+' · '+value.textContent);
                amount.setAttribute('font-size','15');
                amount.setAttribute('fill','#325b35');
                hint.textContent='One reading in this period. '+(earlier?'Try a longer range.':'A second reading will show the change.');
                return;
            }
            // Use the first observed time within the selected range as the origin.
            const start=points[0].time;
            const height=value=>max===min?(top+bottom)/2:top+(high-value)/(high-low)*(bottom-top);
            const ticks=[high,low];
            if(max-min>=2)ticks.push(min+Math.floor((max-min)/2));
            for(const value of new Set(ticks)){
                const y=height(value);
                line(left,y,right,y,'#d7bd89');
                text(left-6,y+4,'end',value.toLocaleString());
            }
            const stamp=time=>new Date(time).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
            text(left,162,'start',stamp(start));text(right,162,'end',stamp(end));
            const path=points.map(point=>{
                point.x=left+(point.time-start)/(end-start)*(right-left);
                point.y=height(point.value);
                return (point.gap?'M':'L')+point.x.toFixed(2)+' '+point.y.toFixed(2);
            }).join(' ');
            svgElement(svg,'path',{d:path,stroke:'#487341','stroke-width':2,'stroke-linejoin':'round',fill:'none'});
            const guide=line(left,top,left,bottom,'#a1783c');guide.setAttribute('stroke-dasharray','3 3');
            points.forEach((point,index)=>svgElement(svg,'circle',{cx:point.x,cy:point.y,r:points.length>60?1.8:3,
                fill:'#487341','data-at':point.time,'data-index':index}));
            const marker=svgElement(svg,'circle',{r:4.5,stroke:'#345928','stroke-width':2,fill:'#fff8e9','pointer-events':'none'});
            let selected;
            function inspect(index){
                if(index===selected)return;
                selected=index;
                const point=points[index];
                guide.setAttribute('x1',point.x);guide.setAttribute('x2',point.x);
                marker.setAttribute('cx',point.x);marker.setAttribute('cy',point.y);
                svg.setAttribute('aria-valuenow',index+1);
                svg.setAttribute('aria-valuetext',describe(point));
            }
            hint.textContent=points.length+' readings · Hover, tap or use ← and →.';
            svg.setAttribute('aria-valuemin',1);svg.setAttribute('aria-valuemax',points.length);
            svg.addEventListener('keydown',event=>{
                const next={ArrowLeft:selected-1,ArrowDown:selected-1,ArrowRight:selected+1,ArrowUp:selected+1,
                    Home:0,End:points.length-1};
                if(!Object.hasOwn(next,event.key))return;
                event.preventDefault();
                inspect(Math.max(0,Math.min(points.length-1,next[event.key])));
            });
            function pointAt(event){
                if(event.target.dataset.index!==undefined)return inspect(Number(event.target.dataset.index));
                const box=svg.getBoundingClientRect();
                if(!box.width)return;
                const x=(event.clientX-box.left)*width/box.width;
                let nearest=0;
                for(let i=1;i<points.length;i++){
                    if(Math.abs(x-points[i].x)<Math.abs(x-points[nearest].x))nearest=i;
                }
                inspect(nearest);
            }
            svg.addEventListener('pointermove',pointAt);
            svg.addEventListener('click',pointAt);
            inspect(points.length-1);
        }
        draw();
    }
