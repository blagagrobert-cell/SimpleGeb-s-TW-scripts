    function updateMounted(document,state){
        const replacement=document.getElementById('sg-combined-records');
        return !state.cancelled&&replacement!==state.panel&&state.mounted===replacement&&
            replacement?.querySelector('[data-role="version"]')?.textContent===`v${state.version}`;
    }
    function prepareExistingPanel(window,existing,launchContext){
        if(!launchContext||window[UPDATE_LAUNCH_KEY]!==launchContext||launchContext.cancelled||launchContext.panel!==existing){
            existing.scrollIntoView?.();return false;
        }
        // Keep the previous panel connected until the replacement acknowledges its mount.
        // Detaching early would dispose its timer, tab channel and native score observer.
        const id=existing.id,hidden=existing.hidden;
        existing.removeAttribute('id');existing.hidden=true;
        const finish=accepted=>{
            if(accepted||launchContext.closedByUser){existing.remove();return;}
            window.document.getElementById(id)?.remove();
            existing.id=id;existing.hidden=hidden;
        };
        if(launchContext.deferRemoval)launchContext.finishHandoff=finish;
        // Older updaters check the same receipt but cannot call finishHandoff.
        else window.queueMicrotask(()=>finish(updateMounted(window.document,launchContext)));
        return true;
    }
    function addEditionHeading(add,heading,launchContext){
        const update=add('button','Update',heading);update.type='button';update.dataset.action='update';update.style.cssText='margin-left:0;vertical-align:middle;';
        const updateStatus=add('small',launchContext?`Updated to v${VERSION}.`:'',heading);updateStatus.dataset.role='update-status';updateStatus.setAttribute('aria-live','polite');updateStatus.style.cssText='font-size:60%;font-weight:normal;margin-left:0;';
        updateStatus.hidden=!updateStatus.textContent;updateStatus.style.display=updateStatus.hidden?'none':'';
        return {update,updateStatus};
    }
    function createEditionControls({window,document,panel,headingControls,isBusy,onActions,launchContext}){
        const {update,updateStatus}=headingControls;
        let panelClosed=false;
        let updateController=null;
        update.onclick=async()=>{
            if(isBusy()||updateController||!panel.isConnected||window[UPDATE_LAUNCH_KEY])return;
            const control=new AbortController(),state={panel,cancelled:false,version:null,deferRemoval:true};updateController=control;window[UPDATE_LAUNCH_KEY]=state;
            let script,timer,rejectUpdate;
            const active=()=>!state.cancelled&&!control.signal.aborted&&window[UPDATE_LAUNCH_KEY]===state;
            const abortedUpdate=()=>{state.cancelled=true;rejectUpdate?.(Error('Update cancelled or timed out.'));};control.signal.addEventListener('abort',abortedUpdate,{once:true});
            const timeout=new Promise((_,reject)=>{rejectUpdate=reject;timer=window.setTimeout(()=>control.abort(),20000);});
            updateStatus.textContent='Checking for updates…';onActions();
            const read=async url=>{const response=await window.fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:control.signal});if(!response.ok)throw Error(`Update request failed (HTTP ${response.status}).`);const value=await response.json();if(!active())throw Error('Update cancelled.');return value;};
            const perform=async()=>{
                const release=await read('https://api.github.com/repos/blagagrobert-cell/SimpleGeb-s-TW-scripts/git/ref/heads/release/combined-records?sg_update='+Date.now()+'-'+Math.random().toString(36).slice(2));
                if(release?.ref!=='refs/heads/release/combined-records'||release.object?.type!=='commit'||typeof release.object.sha!=='string'||!/^[a-f0-9]{40}$/.test(release.object.sha))throw Error('Invalid release metadata.');
                const prefix='https://cdn.jsdelivr.net/gh/blagagrobert-cell/SimpleGeb-s-TW-scripts@'+release.object.sha+'/';
                const metadata=await read(prefix+'package.json');
                if(metadata?.name!=='simplegeb-tw-scripts'||!/^\d+\.\d+\.\d+$/.test(metadata.version||''))throw Error('Invalid release version.');
                const compare=metadata.version.split('.').map(Number),current=VERSION.split('.').map(Number);let order=0;
                for(let i=0;i<3;i++){if(!Number.isSafeInteger(compare[i]))throw Error('Invalid release version.');if(!order&&compare[i]!==current[i])order=compare[i]>current[i]?1:-1;}
                if(order<=0){updateStatus.textContent=order===0?`Already latest (v${VERSION}).`:`Running v${VERSION}; published version is older.`;return;}
                state.version=metadata.version;updateStatus.textContent=`Updating to v${state.version}…`;
                await new Promise((resolve,reject)=>{
                    script=document.createElement('script');script[UPDATE_LAUNCH_KEY]=state;
                    script.src=prefix+'scripts/combined-records.js';script.crossOrigin='anonymous';script.referrerPolicy='no-referrer';
                    script.onload=()=>updateMounted(document,state)?resolve():reject(Error('The new script could not replace the panel.'));
                    script.onerror=()=>reject(Error('The updated script could not load.'));
                    document.head.appendChild(script);
                });
            };
            try{
                await Promise.race([perform(),timeout]);
                state.finishHandoff?.(true);
            }catch(error){
                state.finishHandoff?.(false);
                if(!panelClosed&&!state.closedByUser){
                    if(!panel.isConnected){
                        document.getElementById('sg-combined-records')?.remove();
                        (document.getElementById('content_value')||document.body).prepend(panel);
                    }
                    updateStatus.textContent=control.signal.aborted?'Update cancelled or timed out.':`Update failed: ${error.message}`;
                }
                state.cancelled=true;control.abort();
            }finally{
                state.finishHandoff=null;state.panel=null;
                window.clearTimeout(timer);control.signal.removeEventListener('abort',abortedUpdate);
                if(script){script.onload=script.onerror=null;script.remove();}
                if(window[UPDATE_LAUNCH_KEY]===state)delete window[UPDATE_LAUNCH_KEY];
                if(updateController===control)updateController=null;
                onActions();
            }
        };
        return {
            get busy(){return updateController!==null;},
            setDisabled(value){update.disabled=value;updateStatus.hidden=!updateStatus.textContent;updateStatus.style.display=updateStatus.hidden?'none':'';},
            abort(){updateController?.abort();},
            close(){panelClosed=true;if(launchContext){launchContext.closedByUser=true;launchContext.cancelled=true;}},
            mounted(){if(launchContext)launchContext.mounted=panel;}
        };
    }
