    // Keep the underlying column indices stable for paging, history rows and
    // distance ranks. Only the headers and cells for this table change visibility.
    function createColumnPicker(window,add,parent,settingsKey,{gain,clearGain,reorder,refit}){
        const picker=add('details',undefined,parent);picker.dataset.role='column-picker';
        const summary=add('summary','Columns',picker);
        const counter=add('span',undefined,summary);
        const sheet=add('div',undefined,picker);sheet.dataset.role='column-options';
        const fields=add('div',undefined,sheet);fields.dataset.role='column-checks';
        const footer=add('div',undefined,sheet);footer.dataset.role='column-footer';
        const info=add('span',undefined,footer);
        const reset=add('button','Show all',footer);reset.type='button';reset.dataset.action='reset-columns';
        const done=add('button','Done',footer);done.type='button';done.dataset.action='close-columns';
        const choices=new Map(),inputs=new Map();
        const keyFor=view=>settingsKey+':hidden-columns:'+view;
        const fixed=key=>key==='rank'||key==='name';
        let current,signature='',temporary=false;
        function read(view){
            if(!choices.has(view)){
                const hidden=new Set();
                try{
                    const raw=window.localStorage.getItem(keyFor(view));
                    const saved=raw&&raw.length<1024?JSON.parse(raw):null;
                    if(Array.isArray(saved))for(const key of saved){
                        if(rankingSortKeys.has(key)&&!fixed(key))hidden.add(key);
                    }
                }catch{/* Defaults also work when preferences are unavailable. */}
                choices.set(view,hidden);
            }
            return choices.get(view);
        }
        function save(view){
            try{
                window.localStorage.setItem(keyFor(view),JSON.stringify([...read(view)]));
            }catch{temporary=true;}
        }
        function close(){
            picker.open=false;summary.focus({preventScroll:true});
        }
        done.onclick=close;
        picker.onkeydown=event=>{
            if(event.key==='Escape'&&picker.open){event.preventDefault();event.stopPropagation();close();}
        };
        // Keep a temporarily revealed score visible if its header is used
        // to sort or filter. Neither action changes the saved layout.
        function shown(key){
            const {hidden,state}=current;
            return !hidden.has(key)||gain()===key||state.key===key||state.filters.has(key);
        }
        function apply(table){
            // Reapply on page changes, including when a cached row is reused.
            const visible=current.headers.map(([key])=>shown(key));
            const width=visible.filter(Boolean).length;
            for(const row of table.rows){
                if(row.dataset.role==='player-history'||row.dataset.role==='tribe-breakdown'){
                    row.cells[0].colSpan=width;
                }else{
                    for(let i=0;i<visible.length;i++){
                        const cell=row.cells[i],hide=!visible[i];
                        if(cell.hidden!==hide)cell.hidden=hide;
                    }
                }
            }
        }
        function sync(){
            const {hidden,headers}=current;
            let count=0;
            for(const [key] of headers){
                const input=inputs.get(key);
                input.checked=shown(key);
                if(input.checked)count++;
            }
            counter.textContent=count+'/'+headers.length;
            summary.setAttribute('aria-label','Columns, '+count+' of '+headers.length+' visible');
            reset.disabled=!hidden.size;
            info.textContent=temporary?'Changes apply to this panel only.':'Hiding a column clears its sort and filter.';
        }
        function change(key,show){
            const {hidden,view,state,table}=current;
            let reorderRows=false;
            if(!key)hidden.clear();
            else if(show)hidden.delete(key);
            else{
                hidden.add(key);
                reorderRows=state.filters.delete(key);
                if(state.key===key){state.key='rank';state.direction='asc';reorderRows=true;}
                if(gain()===key){clearGain();reorderRows=true;}
            }
            save(view);sync();
            if(reorderRows)reorder();
            else {apply(table);refit();}
        }
        reset.onclick=()=>change(null,true);
        function bind(view,headers,state,table){
            const hidden=read(view);
            current={view,headers,state,table,hidden};
            const next=view+'|'+headers.map(([key])=>key).join('|');
            if(next!==signature){
                signature=next;inputs.clear();fields.replaceChildren();
                for(const [key,title] of headers){
                    const label=add('label',undefined,fields);
                    const input=add('input',undefined,label);
                    input.type='checkbox';input.dataset.column=key;
                    input.disabled=fixed(key);
                    label.append(title);
                    input.onchange=()=>change(key,input.checked);
                    inputs.set(key,input);
                }
            }
            sync();picker.hidden=false;
        }
        function hide(){picker.hidden=true;picker.open=false;current=null;}
        return {bind,apply,hide};
    }
