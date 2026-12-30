    function playerChartMetrics(includeVillages){
        return [
            ['points','Points'],['oda','ODA'],['odd','ODD'],['ods','ODS'],['odTotal','OD total'],
            ['total','Combined total'],['loot','Plundered'],['scavenge','Scavenged'],
            ...(includeVillages?[['villages','Villages plundered']]:[]),['rank','World rank']
        ];
    }

    // Share choices for the lifetime of the panel. Each chart redraws from its
    // own readings and stops listening when its existing read controller closes.
    function playerChartControls(window,controls,{add,prefix,metrics,selection,signal,draw}){
        const events=selection.events??new window.EventTarget();
        function select(name,options,fallback){
            const input=add(controls,'select');
            input.dataset.field=prefix+'-'+name;
            input.setAttribute('aria-label',(prefix==='history'?'Chart ':'Comparison ')+name);
            for(const [key,label] of options)add(input,'option',label).value=String(key);
            // A snapshot without villages must not erase the remembered metric.
            function restore(){
                input.value=selection[name]??fallback;
                if(input.selectedIndex<0)input.value=fallback;
            }
            restore();
            input.addEventListener('change',()=>{
                selection[name]=input.value;
                events.dispatchEvent(new window.Event(name));
            },{signal});
            events.addEventListener(name,()=>{restore();draw();},{signal});
            return input;
        }
        const metric=select('metric',metrics,'points');
        const range=select('range',[[1,'24 hours'],[7,'7 days'],[30,'30 days']],'1');
        return {metric,range};
    }

    // A lower world rank is an improvement. Missing scores never count as zero.
    function showPlayerChartChange(node,key,from,to,missing=''){
        const rank=key==='rank';
        const change=from==null||to==null?null:rank?from-to:to-from;
        node.dataset.sign=change>0?'gain':change<0?'loss':'';
        node.textContent=change===null?missing:rank&&change!==0?
            (change>0?'↑':'↓')+Math.abs(change).toLocaleString():
            (change>0?'+':'')+change.toLocaleString();
    }
