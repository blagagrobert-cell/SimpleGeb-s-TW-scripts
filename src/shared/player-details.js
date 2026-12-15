    // Row elements are reused across pages. Keep the expansion separate so
    // neither the chart nor an in-flight lookup can follow a detached row.
    function createPlayerDetails(window,add,cache,base,getModel){
        const document=window.document;
        // Share only the two chart choices across expansions in this panel.
        const selection={};
        let active;
        function close(focus=false){
            if(!active)return;
            const {controller,button,tr}=active;
            active=null;
            controller.abort();
            button.setAttribute('aria-expanded','false');
            button.removeAttribute('aria-controls');
            tr.remove();
            if(focus)button.focus({preventScroll:true});
        }
        function escape(event){
            if(event.key==='Escape'&&active){
                event.stopPropagation();
                close(true);
            }
        }
        async function toggle(button,id){
            const same=active?.button===button;
            close();
            const model=getModel();
            if(same||!model?.complete||!button.isConnected)return;
            // Distance sorting replaces rank with a position in the filtered list.
            const row=model.rows.find(player=>player.id===id);
            if(!row)return;
            const parent=button.closest('tr'),tr=document.createElement('tr');
            tr.dataset.role='player-history';
            tr.id='sg-player-history';
            const cell=add('td',undefined,tr);
            cell.colSpan=parent.cells.length;
            const heading=add('div',undefined,cell);
            heading.dataset.role='player-history-heading';
            add('strong','Player history · '+row.name,heading);
            const dismiss=add('button','Close history',heading);
            dismiss.type='button';dismiss.dataset.action='close-player-history';
            dismiss.onclick=()=>close(true);
            tr.onkeydown=escape;
            const body=add('div','Reading local history…',cell);
            body.dataset.role='player-history-body';
            parent.after(tr);
            button.setAttribute('aria-controls',tr.id);
            button.setAttribute('aria-expanded','true');
            const controller=new window.AbortController();
            active={controller,button,tr};
            let samples;
            try{
                samples=await cache.readPlayerHistory(base,{id,includeVillages:model.includeVillages,
                    fullLoadedAt:model.loadedAt,statsLoadedAt:model.statsLoadedAt,currentRows:model.rows,signal:controller.signal});
            }catch{
                if(!controller.signal.aborted)body.textContent='Could not read local history. Close and reopen this row to retry.';
                return;
            }
            if(controller.signal.aborted||!tr.isConnected||model!==getModel())return;
            body.replaceChildren();
            renderPlayerHistory(window,body,{row,model,samples,selection});
        }
        function attach(cell,row){
            cell.classList.add('sg-player');
            const button=add('button',undefined,cell);
            button.className='';button.type='button';button.dataset.action='player-history';
            button.title='Player history for '+row.name;
            button.setAttribute('aria-label',button.title);
            button.setAttribute('aria-expanded','false');
            const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');
            svg.setAttribute('viewBox','0 0 16 16');
            svg.setAttribute('aria-hidden','true');
            path.setAttribute('d','M1.5 2v12H15 M4 10l3-4 3 2 4-5');
            path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');
            path.setAttribute('stroke-width','1.65');path.setAttribute('stroke-linejoin','round');
            svg.append(path);button.append(svg);cell.prepend(button);
            button.onclick=()=>toggle(button,row.id);
            button.onkeydown=escape;
        }
        return {attach,close};
    }
