    function personalSeconds(time){
        if(!validPersonalTime(time))return NaN;
        const [h,m,s]=time.split(':').map(Number);
        return h*3600+m*60+s;
    }

    // Use the server clock attached to each amount. Reopening cached values
    // hours later must not lower the estimate or turn a page fragment into a day.
    function projectResources(data){
        if(!data||data.pageOnly||![data.total,data.loot,data.scavenge].every(validSnapshotScore)||
            data.total!==data.loot+data.scavenge)return null;
        const estimate={};
        for(const key of ['loot','scavenge']){
            const seconds=personalSeconds(data.serverTimes?.[key]??data.time);
            if(!(seconds>=3600))return null;
            estimate[key]=Math.round(data[key]*(86400/seconds));
        }
        estimate.total=estimate.loot+estimate.scavenge;
        return validSnapshotScore(estimate.total)?estimate:null;
    }

    function comparePersonalDays(rows,date,current){
        const today=Date.parse(date+'T00:00:00Z');
        const cutoff=current?personalSeconds(current.time.slice(-8)):NaN;
        const matches=new Map(),latest=new Map();
        // Rows are chronological. Take at most one reading per calendar day,
        // never a later time just because it falls closer to the cutoff.
        for(const row of rows){
            const days=(today-Date.parse(row.date+'T00:00:00Z'))/86400000;
            if(days<0||days>30)continue;
            latest.set(days,row);
            const age=cutoff-personalSeconds(row.time.slice(-8));
            if(days>=1&&days<=7&&age>=0&&age<=3600)matches.set(days,row);
        }
        const average=key=>matches.size?[...matches.values()].reduce((sum,item)=>sum+item[key],0)/matches.size:null;
        return {latest,yesterday:matches.get(1),count:matches.size,average};
    }

    function createDailyPerformance(window,add,section,world,todayCache){
        const store=createPersonalHistory(window,world);
        const block=add('div');block.dataset.role='daily-performance';section.after(block);
        const strip=add('div',undefined,block);strip.dataset.role='daily-strip';
        const projection=add('span',undefined,strip);projection.dataset.role='today-projection';
        const toggle=add('button','Daily history',strip);
        toggle.type='button';toggle.className='';toggle.dataset.action='daily-history';
        toggle.setAttribute('aria-expanded','false');
        const body=add('div',undefined,block);body.hidden=true;body.id='sg-daily-history';
        toggle.setAttribute('aria-controls',body.id);
        const labels={total:'Total',loot:'Plundered',scavenge:'Scavenged',villages:'Villages plundered'};
        const number=value=>value==null?'—':Math.round(value).toLocaleString();
        let data,record,day,rows=null,error='',pending=false,generation=0,disposed=false;
        function makeTable(role,titles,parent=body){
            const table=add('table',undefined,parent);
            table.className='vis';table.dataset.role=role;
            const head=add('tr',undefined,add('thead',undefined,table));
            for(const title of titles)add('th',title,head).scope='col';
            return add('tbody',undefined,table);
        }
        function draw(){
            if(body.hidden||disposed)return;
            body.replaceChildren();
            if(error)add('div',error,body).setAttribute('role','status');
            if(!rows){
                if(!error)add('div','Reading local history…',body);
                return;
            }
            const current=data&&!data.pageOnly&&!data.mixed?data:null;
            const {latest,yesterday,count,average}=comparePersonalDays(rows,day,current);
            if(current){
                const summary=makeTable('daily-comparison',['Metric','Today','Yesterday'+(yesterday?' · '+yesterday.time.slice(-8):''),
                    '7-day avg ('+count+'/7)','vs avg','To beat record']);
                for(const [key,label] of Object.entries(labels)){
                    const tr=add('tr',undefined,summary);tr.dataset.metric=key;
                    add('th',label,tr).scope='row';
                    const avg=average(key);
                    for(const value of [current[key],yesterday?.[key],avg])add('td',number(value),tr);
                    const change=avg>0?Math.round((current[key]/avg-1)*1000)/10:null;
                    const delta=add('td',change==null?'—':(change>0?'+':'')+change.toLocaleString()+'%',tr);
                    if(change)delta.dataset.sign=change>0?'gain':'loss';
                    // The resource records can come from different days.
                    const best=key==='total'?null:record?.[key];
                    add('td',best>0?(current[key]>best?'Beaten':number(best-current[key]+1)):'—',tr);
                }
                add('div','Compared at '+current.time.slice(-8)+' server time. Each day contributes its latest saved reading at or up to one hour before that time. Missing days are skipped. The total combines separate records.',body);
            }else add('div','Use Refresh today for a complete reading to compare with past days.',body);
            if(latest.size){
                const log=add('details',undefined,body);
                add('summary','Last reading per day · '+latest.size+(latest.size===1?' day':' days'),log);
                const best=[];
                for(const days of [7,30]){
                    let highest;
                    for(const [age,row] of latest)if(age>=1&&age<=days&&(!highest||row.total>highest.total))highest=row;
                    if(highest)best.push(days+' days · '+number(highest.total)+' on '+highest.date+' at '+highest.time.slice(-8));
                }
                if(best.length)add('div','Best observed totals over the previous '+best.join('  /  '),log);
                const list=makeTable('daily-log',['Server date','Last read',...Object.values(labels)],log);
                for(const row of [...latest.values()].reverse()){
                    const tr=add('tr',undefined,list);
                    add('th',row.date,tr).scope='row';
                    add('td',row.time.slice(-8),tr);
                    for(const key of Object.keys(labels))add('td',number(row[key]),tr);
                }
            }else add('div','No daily readings saved yet.',body);
            const footer=add('div',undefined,body);footer.dataset.role='daily-privacy';
            add('span','This browser saves the last complete reading per server hour for today and the previous 30 days. Readings may be partial days.',footer);
            const clear=add('button','Clear personal history',footer);
            clear.type='button';clear.dataset.action='clear-personal-history';clear.disabled=!rows.length||Boolean(pending);
            clear.onclick=()=>{
                if(!todayCache.eligible()||!window.confirm('Clear saved personal history for this player and world? Today and the rankings will stay.'))return;
                clear.disabled=true;run('clear');
            };
        }
        async function run(action,value){
            const ticket=++generation;
            pending=true;
            try{
                const result=await store[action](value);
                if(disposed||ticket!==generation||!todayCache.eligible())return;
                if(action==='clear'&&!result)throw Error();
                rows=action==='clear'?[]:result;error='';
            }catch{
                if(disposed||ticket!==generation)return;
                error=action==='clear'?'Could not clear personal history.':'Personal history unavailable. Reopen to retry.';
                if(action!=='clear')rows=null;
            }finally{
                if(!disposed&&ticket===generation){
                    pending=false;
                    if(todayCache.eligible()&&day===serverDay(window.document))draw();
                }
            }
        }
        function collapse(){
            body.hidden=true;body.replaceChildren();toggle.setAttribute('aria-expanded','false');
        }
        toggle.onclick=()=>{
            if(!body.hidden){collapse();return;}
            if(!todayCache.eligible()||day!==serverDay(window.document))return;
            body.hidden=false;toggle.setAttribute('aria-expanded','true');
            rows=null;error='';
            if(!pending)run('read');
            draw();
        };
        function update(value,ownRecord,expired){
            const next=serverDay(window.document);
            if(expired||day!==next){
                collapse();rows=null;error='';
                generation++;pending=false;
            }
            day=next;data=!expired&&day&&value?.date===day?value:null;record=ownRecord;
            const estimate=projectResources(data);
            toggle.hidden=expired||!day||!todayCache.eligible();
            block.hidden=!estimate&&toggle.hidden;
            projection.replaceChildren();
            projection.removeAttribute('title');
            if(estimate){
                projection.title='Estimated at server midnight if each resource keeps its average pace since midnight at the time it was read.';
                add('span','Est. by midnight',projection);
                add('strong','≈ '+number(estimate.total)+' total',projection);
                add('span',number(estimate.loot)+' plundered',projection);
                add('span',number(estimate.scavenge)+' scavenged',projection);
            }else if(!toggle.hidden){
                const early=data&&!data.pageOnly&&['loot','scavenge'].some(key=>personalSeconds(data.serverTimes?.[key]??data.time)<3600);
                projection.textContent=early?'Midnight estimate available with readings from 01:00 server time.':'Refresh today for a midnight estimate.';
            }
            draw();
        }
        return {update,dayChanged:next=>day!==next,save:value=>run('save',value),dispose(){disposed=true;collapse();}};
    }
