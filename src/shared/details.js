    // Watch just a native label and its immediate replacement point. Changes inside
    // the panel, in the rankings or on the game clock do not trigger a new reading.
    function observeNativeLabel(window,panel,read) {
        let label=panel.isConnected&&read();
        if(!label||!window.MutationObserver)return ()=>{};
        const observer=new window.MutationObserver(records=>{
            if(!panel.isConnected){observer.disconnect();return;}
            if(label.isConnected&&!records.some(record=>label.contains(record.target)))return;
            const replacement=read();
            if(replacement&&label!==replacement){label=replacement;connect();}
        });
        function connect(){
            observer.disconnect();
            observer.observe(label,{subtree:true,characterData:true,childList:true});
            observer.observe(label.parentNode,{childList:true});
            observer.observe(panel.parentNode,{childList:true});
        }
        connect();
        return ()=>observer.disconnect();
    }

    // The value belongs to the currently visible game page, never to a stored snapshot.
    function showPagePoints(window,panel,element) {
        const document=window.document;
        let hasNative=false;
        return observeNativeLabel(window,panel,()=>{
            const native=document.getElementById('rank_points');
            if(native&&panel.contains(native))return null;
            if(native)hasNative=true;
            let value;
            try {
                if(native)value=parseScore(native.textContent);
                else if(!hasNative)value=window.game_data?.player?.points;
            } catch {value=null;}
            element.hidden=!validSnapshotScore(value);
            element.replaceChildren();
            if(element.hidden){element.removeAttribute('aria-label');return native;}
            const label=document.createElement('span');
            label.textContent='Points · ';
            element.setAttribute('aria-label','Your points on the current page: '+value.toLocaleString());
            element.append(label,value.toLocaleString());
            return native;
        });
    }

    // One text-only tooltip outside the horizontally scrolling table serves all record values.
    function createRecordDates(window,panel) {
        const document=window.document,tip=document.createElement('span');
        tip.dataset.role='record-date';tip.id='sg-record-date';tip.setAttribute('role','tooltip');
        tip.style.cssText='position:fixed;z-index:100000;max-width:min(24em,90vw);box-sizing:border-box;padding:5px 8px;background:#3a2617;color:#fff4d6;border:1px solid #816441;border-radius:4px;box-shadow:0 2px 6px #0004;pointer-events:none;overflow-wrap:anywhere;';
        tip.hidden=true;panel.append(tip);
        let target=null;
        const dismiss=event=>{if(!target?.contains(event.target))hide();};
        const escape=event=>{if(event.key==='Escape')hide();};
        function hide(){
            if(!target)return;
            target.removeAttribute('aria-describedby');target=null;tip.hidden=true;tip.textContent='';
            document.removeEventListener('pointerdown',dismiss,true);
            document.removeEventListener('keydown',escape,true);
            window.removeEventListener('scroll',hide,true);
            window.removeEventListener('resize',hide);
        }
        function show(button){
            if(target===button)return;
            hide();target=button;
            tip.textContent=button.dataset.recordDate;tip.hidden=false;
            button.setAttribute('aria-describedby',tip.id);
            const rect=button.getBoundingClientRect();
            const left=Math.max(4,Math.min(rect.left+(rect.width-tip.offsetWidth)/2,window.innerWidth-tip.offsetWidth-4));
            const top=rect.top>=tip.offsetHeight+6?rect.top-tip.offsetHeight-5:rect.bottom+5;
            tip.style.left=left+'px';tip.style.top=Math.max(4,Math.min(top,window.innerHeight-tip.offsetHeight-4))+'px';
            document.addEventListener('pointerdown',dismiss,true);
            document.addEventListener('keydown',escape,true);
            window.addEventListener('scroll',hide,true);
            window.addEventListener('resize',hide);
        }
        function attach(cell,label,date){
            if(!date||date==='—')return;
            const button=document.createElement('button');
            button.type='button';button.dataset.recordDate=label+' · '+date;
            button.textContent=cell.textContent;
            button.setAttribute('aria-label',label+' '+cell.textContent+' · '+date);
            button.style.cssText='background:none;border:0;padding:0;margin:0;color:inherit;font:inherit;text-decoration:underline dotted;text-underline-offset:3px;cursor:help;';
            button.onmouseenter=button.onfocus=button.onclick=()=>show(button);
            button.onmouseleave=button.onblur=()=>{if(target===button)hide();};
            cell.replaceChildren(button);
        }
        return {attach,hide};
    }
