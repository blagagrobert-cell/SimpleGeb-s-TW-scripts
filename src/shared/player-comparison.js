    // Each cursor position represents a real observation shared by the selected players.
    function renderPlayerComparison(window,container,{rows,model,histories,selection={}}) {
        const document=window.document;
        function add(parent,tag,text,role){
            const node=document.createElement(tag);
            if(text!==undefined)node.textContent=text;
            if(role)node.dataset.role=role;
            parent.append(node);
            return node;
        }
        const scope='#sg-combined-records div[data-role="player-comparison-body"]';
        add(container,'style',`
${scope} { container:sg-comparison / inline-size; min-width:0; color:#37230f; font:normal 12px/1.35 Verdana,Arial,sans-serif; text-align:left; font-variant-numeric:tabular-nums; }
${scope} [data-role=comparison-controls] { display:flex; flex-wrap:wrap; align-items:center; gap:5px; margin-bottom:6px; }
${scope} select[data-field=comparison-metric] { min-width:0; font-weight:bold; }
${scope} [data-role=comparison-hint] { margin-left:auto; color:#704824; font-size:93%; }
${scope} [data-role=comparison-grid] { display:grid; grid-template-columns:minmax(0,1.12fr) minmax(0,1fr); gap:8px; align-items:start; }
${scope} [data-role=comparison-grid] > div { min-width:0; }
${scope} [data-role=comparison-plot] { background:#fff8e9; border:1px solid #bb945d99; padding:4px; display:grid; place-items:center; }
${scope} svg { display:block; width:100%; max-width:540px; height:auto; }
${scope} svg[role=slider] { cursor:crosshair; touch-action:pan-y; }
${scope} [data-role=comparison-reading] { display:flex; flex-wrap:wrap; gap:2px 12px; color:#704824; margin-bottom:5px; font-size:94%; }
${scope} table { width:100%; border-collapse:collapse; margin:0; font:inherit; color:inherit; background:#fff6e2; }
${scope} :is(th,td) { background:none; color:inherit; text-align:right; padding:4px; white-space:nowrap; }
${scope} th:first-child { text-align:left; white-space:normal; overflow-wrap:anywhere; }
${scope} thead tr { background:#eac887; color:#573412; }
${scope} tbody tr { border-bottom:1px solid #bb945d70; }
${scope} tbody tr:nth-child(even) { background:#f7e9c9; }
${scope} tbody th { min-width:6em; }
${scope} button { display:flex; align-items:center; gap:5px; padding:0; border:0; box-shadow:none; background:none; color:inherit; font:inherit; text-align:left; cursor:pointer; white-space:normal; overflow-wrap:anywhere; text-decoration:underline dotted; text-underline-offset:2px; }
${scope} button:is(:hover,[aria-pressed=true]) { text-decoration:underline; }
${scope} button span { flex:none; width:1.55em; line-height:1.55; border-radius:50%; color:white; text-align:center; }
${scope} [data-role=comparison-latest] { font-weight:bold; }
${scope} td[data-sign=gain] { color:#236124; }
${scope} td[data-sign=loss] { color:#982d21; }
@container sg-comparison (max-width:760px) {
    ${scope} [data-role=comparison-grid] { grid-template-columns:minmax(0,1fr); }
    ${scope} [data-role=comparison-hint] { margin:0; }
    ${scope} :is(th,td) { font-size:11px; padding:3px; }
    ${scope} tbody th { min-width:5em; }
    ${scope} svg text { font-size:13px; }
}
`);
        const controls=add(container,'div',undefined,'comparison-controls');
        function select(name,options,fallback){
            const input=add(controls,'select');
            input.dataset.field='comparison-'+name;
            input.setAttribute('aria-label','Comparison '+name);
            for(const [key,label] of options)add(input,'option',label).value=String(key);
            input.value=selection[name]??fallback;
            if(input.selectedIndex<0)input.value=fallback;
            input.addEventListener('change',()=>{selection[name]=input.value;draw();});
            return input;
        }
        const metric=select('metric',[
            ['points','Points'],['oda','ODA'],['odd','ODD'],['ods','ODS'],['odTotal','OD total'],
            ['total','Combined total'],['loot','Plundered'],['scavenge','Scavenged'],
            ...(model.includeVillages?[['villages','Villages plundered']]:[]),['rank','World rank']
        ],'points');
        const range=select('range',[[1,'24 hours'],[7,'7 days'],[30,'30 days']],'1');
        const hint=add(controls,'span',undefined,'comparison-hint');
        const grid=add(container,'div',undefined,'comparison-grid');
        const seriesColors=['#35642d','#265c9a','#a64021','#734083','#85600c'];
        const format=value=>value==null?'—':value.toLocaleString();
        const date=time=>new Date(time).toLocaleString();
        function draw(){
            grid.replaceChildren();
            const key=metric.value,label=metric.selectedOptions[0].textContent;
            const score=PLAYER_SNAPSHOT_SCORES.includes(key),rank=key==='rank';
            const current=score?model.statsLoadedAt:model.loadedAt,end=current||model.loadedAt;
            const cutoff=end-Number(range.value)*86400000;
            const value=row=>validSnapshotScore(row[key])&&(!rank||row[key]>0)?row[key]:null;
            const times=new Set();
            const series=rows.map((row,index)=>{
                const values=new Map();
                for(const sample of histories.get(String(row.id))||[]){
                    if(sample.loadedAt<cutoff||sample.loadedAt>=end||(!score&&!sample.full))continue;
                    times.add(sample.loadedAt);
                    values.set(sample.loadedAt,sample.valid===false?null:value(sample));
                }
                // The displayed row wins over a saved copy at the same timestamp.
                if(current){times.add(current);values.set(current,value(row));}
                return {row,values,index,color:seriesColors[index],latest:values.get(current)};
            });
            const timeline=[...times].sort((a,b)=>a-b);
            const readings=timeline.filter(time=>series.some(item=>item.values.get(time)!=null));
            if(!readings.length){
                hint.textContent='Try a different metric or time range.';
                add(grid,'div','No '+label+' readings in this period.');
                return;
            }
            const single=readings.length===1,start=readings[0],compare=start!==current;
            hint.textContent=single?'One reading in this period.':'Hover, tap or use ← and → to compare with the latest reading.';
            const plot=add(grid,'div',undefined,'comparison-plot'),details=add(grid,'div');
            const dates=add(details,'div',undefined,'comparison-reading');
            const selectedDate=compare?add(dates,'span'):null;
            add(dates,'span',current?'Latest · '+date(current)+(model.saved?'':' · Unsaved'):'Latest unavailable');
            const scroll=add(details,'div');scroll.style.overflowX='auto';
            const table=add(scroll,'table',undefined,'comparison-legend');
            table.setAttribute('aria-label',label+' by player');
            const header=add(add(table,'thead'),'tr'),body=add(table,'tbody');
            for(const caption of compare?['Player','Selected','Latest','Change']:['Player','Latest'])add(header,'th',caption).scope='col';
            function shape(parent,tag,attributes,text){
                const element=document.createElementNS('http://www.w3.org/2000/svg',tag);
                for(const [name,value] of Object.entries(attributes))element.setAttribute(name,String(value));
                if(text!==undefined)element.textContent=text;
                parent.append(element);
                return element;
            }
            const values=series.flatMap(item=>[...item.values.values()].filter(v=>v!=null));
            const min=Math.min(...values),max=Math.max(...values);
            const high=rank?min:max,low=rank?max:min;
            const width=400,left=10+Math.max(3,format(high).length,format(low).length)*8,right=390,top=12,bottom=single?92:147;
            const x=time=>left+(time-start)/(end-start)*(right-left);
            const y=value=>high===low?(top+bottom)/2:top+(high-value)/(high-low)*(bottom-top);
            const svg=shape(plot,'svg',{viewBox:'0 0 '+width+' '+(bottom+30),'data-role':'comparison-chart',
                role:single?'img':'slider','aria-label':label+' comparison',tabindex:0});
            const text=(x,y,anchor,label)=>shape(svg,'text',{x,y,fill:'#704824','text-anchor':anchor,'font-size':12},label);
            for(const value of new Set([high,low,min+Math.floor((max-min)/2)])){
                shape(svg,'line',{x1:left,x2:right,y1:y(value),y2:y(value),stroke:'#d7bd89'});
                text(left-6,y(value)+4,'end',format(value));
            }
            if(!single){
                const stamp=time=>new Date(time).toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
                text(left,bottom+23,'start',stamp(start));text(right,bottom+23,'end',stamp(end));
            }
            const guide=single?null:shape(svg,'line',{y1:top,y2:bottom,stroke:'#92652d','stroke-dasharray':'3 3'});
            let highlighted;
            function highlight(item){
                highlighted=highlighted===item?null:item;
                for(const other of series){
                    other.button.setAttribute('aria-pressed',String(other===highlighted));
                    other.group.setAttribute('opacity',!highlighted||highlighted===other?1:.22);
                }
                if(highlighted)svg.append(highlighted.group);
            }
            for(const item of series){
                const {row,values,index,color,latest}=item;
                const tr=add(body,'tr');tr.dataset.player=row.id;
                const th=add(tr,'th');th.scope='row';
                const button=item.button=add(th,'button');button.type='button';
                button.title='Highlight this player';button.setAttribute('aria-label','Highlight '+row.name);
                button.setAttribute('aria-pressed','false');
                add(button,'span',index+1).style.backgroundColor=color;
                button.append(row.name);button.onclick=()=>highlight(item);
                if(compare)item.reading=add(tr,'td');
                add(tr,'td',format(latest),'comparison-latest');
                if(compare)item.change=add(tr,'td');
                const group=item.group=shape(svg,'g',{'data-player':row.id,fill:color});
                // Without a time interval, separate tied players by legend number.
                const slot=left+(index+.5)*(right-left)/series.length;
                if(single)text(slot,bottom+21,'middle',index+1).setAttribute('fill',color);
                let gap=true;
                const path=[],points=[];
                for(const time of timeline){
                    const value=values.get(time);
                    if(value==null){gap=true;continue;}
                    const cx=single?slot:x(time),cy=y(value);
                    path.push((gap?'M':'L')+cx.toFixed(2)+' '+cy.toFixed(2));
                    points.push({cx,cy,'data-at':time});
                    gap=false;
                }
                if(path.some(part=>part.startsWith('L')))shape(group,'path',{d:path.join(' '),fill:'none',stroke:color,
                    'stroke-linejoin':'round','stroke-width':2,'stroke-dasharray':['none','7 3','3 2','9 3 2 3','2 3'][index]});
                for(const point of points)shape(group,'circle',{...point,r:single?5:points.length>60?1.6:2.7});
                if(!single)item.marker=shape(group,'circle',{r:4.5,stroke:color,'stroke-width':2,fill:'#fff8e9','pointer-events':'none'});
            }
            let selected;
            function inspect(index){
                if(index===selected)return;
                selected=index;
                const time=readings[index],description=[label,date(time)];
                if(selectedDate)selectedDate.textContent='Selected · '+date(time);
                if(guide){guide.setAttribute('x1',x(time));guide.setAttribute('x2',x(time));}
                for(const item of series){
                    const value=item.values.get(time),latest=item.latest;
                    description.push(item.row.name+' '+format(value));
                    if(item.marker){
                        item.marker.setAttribute('visibility',value==null?'hidden':'visible');
                        if(value!=null){item.marker.setAttribute('cx',x(time));item.marker.setAttribute('cy',y(value));}
                    }
                    if(!compare)continue;
                    item.reading.textContent=format(value);
                    const change=value==null||latest==null||time===current?null:rank?value-latest:latest-value;
                    item.change.dataset.sign=change>0?'gain':change<0?'loss':'';
                    item.change.textContent=!change?format(change):rank?(change>0?'↑':'↓')+format(Math.abs(change)):
                        (change>0?'+':'')+format(change);
                }
                if(single)svg.setAttribute('aria-label',description.join(' · '));
                else{
                    svg.setAttribute('aria-valuenow',index+1);
                    svg.setAttribute('aria-valuetext',description.join(' · '));
                }
            }
            inspect(0);
            if(single)return;
            svg.setAttribute('aria-valuemin',1);svg.setAttribute('aria-valuemax',readings.length);
            svg.addEventListener('keydown',event=>{
                const move={ArrowLeft:selected-1,ArrowDown:selected-1,ArrowRight:selected+1,ArrowUp:selected+1,Home:0,End:readings.length-1};
                if(!Object.hasOwn(move,event.key))return;
                event.preventDefault();
                inspect(Math.max(0,Math.min(readings.length-1,move[event.key])));
            });
            function pointAt(event){
                if(event.target.dataset.at)return inspect(readings.indexOf(Number(event.target.dataset.at)));
                const box=svg.getBoundingClientRect();
                if(!box.width)return;
                const position=(event.clientX-box.left)*width/box.width;
                let nearest=0;
                for(let i=1;i<readings.length;i++){
                    if(Math.abs(x(readings[i])-position)<Math.abs(x(readings[nearest])-position))nearest=i;
                }
                inspect(nearest);
            }
            svg.addEventListener('pointermove',pointAt);
            svg.addEventListener('click',pointAt);
        }
        draw();
    }
