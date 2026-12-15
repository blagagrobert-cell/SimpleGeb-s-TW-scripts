    // Each view has independent, local-only sorting and filters. Never rewrite snapshot ranks.
    function createRankingColumns(window,panel,add,redraw) {
        const document=window.document;
        const initial=()=>({key:'rank',direction:'asc',filters:new Map()});
        const views={players:initial(),tribes:initial(),performance:initial(),favorites:initial()};
        let closeMenu=()=>{};
        function prepare(view,byDistance,includeVillages) {
            closeMenu();
            const state=views[view];
            if(view!=='tribes'&&Boolean(state.distanceMode)!==byDistance){
                state.distanceMode=byDistance;
                state.key='rank';state.direction='asc';
                state.filters.delete('distance');state.filters.delete('rank');
            }
            if(!includeVillages){
                for(const other of Object.values(views)){
                    other.filters.delete('villages');
                    if(other.key==='villages'){other.key='rank';other.direction='asc';}
                }
            }
            return state;
        }
        function filterRows(rows,filters) {
            for(const [key,filter] of filters){
                rows=rows.filter(row=>{
                    const value=rankingValue(row,key);
                    if(value===null)return false;
                    if(filter.text!==undefined)return value.toLowerCase().includes(filter.text.toLowerCase());
                    return value>=filter.min&&value<=filter.max;
                });
            }
            return rows;
        }
        function apply(rows,state) {
            rows=filterRows(rows,state.filters);
            if(state.key==='rank'&&state.direction==='asc')return rows;
            return sortRankingRows(rows,state.key,state.direction);
        }
        function openFilter(anchor,state,key,title) {
            if(anchor.getAttribute('aria-expanded')==='true'){closeMenu();return;}
            closeMenu();
            const current=state.filters.get(key);
            const form=add('form',undefined,panel);
            form.dataset.role='column-filter';form.setAttribute('role','dialog');
            form.setAttribute('aria-label','Filter by '+title);form.autocomplete='off';
            add('strong','Filter by '+title,form);
            const fields=add('div',undefined,form);
            const field=(caption,name,value)=>{
                const input=add('input',undefined,add('label',caption,fields));
                input.name=name;input.dataset.bound=name;
                if(name==='text'){input.type='search';input.maxLength=256;}
                else {
                    input.type='number';
                    if(key!=='stable'&&key!=='average')input.min='0';
                    input.step=key==='distance'||key==='average'?'any':'1';input.max=String(Number.MAX_SAFE_INTEGER);
                }
                if(value!=null&&(Number.isFinite(value)||name==='text'))input.value=String(value);
                return input;
            };
            const text=key==='name'||key==='tribe';
            const first=text?field('Contains','text',current?.text):field('Minimum','min',current?.min);
            const last=text?null:field('Maximum','max',current?.max);
            const error=add('span',undefined,form);error.setAttribute('role','alert');
            const actions=add('div',undefined,form);
            const submit=add('button','Apply',actions);submit.type='submit';submit.dataset.action='apply-column';
            const clear=add('button','Clear filter',actions);clear.type='button';clear.dataset.action='clear-column';
            const cancel=add('button','Cancel',actions);cancel.type='button';
            const outside=event=>{if(!form.contains(event.target)&&!anchor.contains(event.target))closeMenu();};
            const escape=event=>{if(event.key==='Escape'){event.preventDefault();closeMenu();anchor.focus({preventScroll:true});}};
            const position=()=>{
                const r=anchor.getBoundingClientRect();
                const left=Math.max(6,Math.min(r.right-form.offsetWidth,window.innerWidth-form.offsetWidth-6));
                const top=r.bottom+form.offsetHeight+6<=window.innerHeight?r.bottom+3:r.top-form.offsetHeight-3;
                form.style.left=left+'px';form.style.top=Math.max(6,top)+'px';
            };
            closeMenu=()=>{
                form.remove();anchor.setAttribute('aria-expanded','false');
                document.removeEventListener('pointerdown',outside,true);
                document.removeEventListener('focusin',outside,true);
                document.removeEventListener('keydown',escape,true);
                window.removeEventListener('resize',position);
                window.removeEventListener('scroll',position,true);
                closeMenu=()=>{};
            };
            const commit=filter=>{
                if(filter)state.filters.set(key,filter);else state.filters.delete(key);
                closeMenu();redraw('filter',key);
            };
            cancel.onclick=()=>{closeMenu();anchor.focus({preventScroll:true});};
            clear.onclick=()=>commit(null);
            form.onsubmit=event=>{
                event.preventDefault();
                if(!form.checkValidity())return;
                if(text){const query=first.value.trim();commit(query?{text:query}:null);return;}
                if(!first.value&&!last.value){commit(null);return;}
                const min=first.value?first.valueAsNumber:first.min==='0'?0:-Infinity,max=last.value?last.valueAsNumber:Infinity;
                if(min>max){error.textContent='Minimum must not exceed maximum.';position();return;}
                commit({min,max});
            };
            anchor.setAttribute('aria-expanded','true');
            document.addEventListener('pointerdown',outside,true);
            document.addEventListener('focusin',outside,true);
            document.addEventListener('keydown',escape,true);
            window.addEventListener('resize',position);
            window.addEventListener('scroll',position,true);
            position();first.focus({preventScroll:true});first.select();
        }
        function header(tr,state,key,title,disabled,help,gain) {
            const th=add('th',undefined,tr);th.scope='col';
            if(key!=='name'&&key!=='tribe')th.classList.add('sg-numeric');
            if(disabled){th.textContent=title;return;}
            const selected=key===(gain||state.key);
            if(selected)th.setAttribute('aria-sort',!gain&&state.direction==='asc'?'ascending':'descending');
            if(selected&&gain)th.dataset.gains='true';
            const sort=add('button',title,th);sort.className='';sort.type='button';sort.dataset.sort=key;
            const direction=selected&&!gain?(state.direction==='asc'?'desc':'asc'):defaultSortDirection(key);
            sort.setAttribute('aria-label','Sort '+title+' '+(direction==='asc'?'ascending':'descending'));
            if(selected&&gain)sort.setAttribute('aria-label','Highest change first. Sort by current '+title);
            if(help)sort.title=help;
            sort.onclick=()=>{state.key=key;state.direction=direction;redraw('sort',key);};
            const filter=add('button',undefined,th);filter.className='';filter.type='button';filter.dataset.filter=key;
            filter.setAttribute('aria-haspopup','dialog');filter.setAttribute('aria-expanded','false');
            const active=state.filters.get(key);
            const criteria=active?(active.text??((active.min===-Infinity?'−∞':active.min)+' – '+(active.max===Infinity?'∞':active.max))):'';
            filter.setAttribute('aria-label','Filter by '+title+(active?' · '+criteria:''));
            if(active)th.dataset.filtered='true';
            filter.onclick=()=>openFilter(filter,state,key,title);
        }
        return {prepare,filterRows,apply,header,close:()=>closeMenu(),hasFilters:view=>views[view].filters.size>0,clear:view=>views[view].filters.clear()};
    }
