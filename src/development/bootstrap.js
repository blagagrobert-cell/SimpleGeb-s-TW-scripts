    const UPDATE_LAUNCH_KEY='__sgCombinedRecordsUpdateV1';
    // Keep this protocol stable: an older cached entry can launch a newer immutable file.
    const LATEST_LAUNCH_KEY='__sgCombinedRecordsLatestV1';
    const browser=typeof module!=='undefined'&&module.exports?null:typeof window!=='undefined'?window:null;
    const entry=browser?.document?.currentScript,entryLaunch=entry?.[LATEST_LAUNCH_KEY];
    const entryUpdate=entry?.[UPDATE_LAUNCH_KEY];
    if(entryUpdate&&(entryUpdate.cancelled||browser[UPDATE_LAUNCH_KEY]!==entryUpdate||entryUpdate.version!==VERSION||!entryUpdate.panel?.isConnected))return;
    if(entryLaunch&&(entryLaunch.cancelled||browser[LATEST_LAUNCH_KEY]!==entryLaunch))return;
    if(browser&&isAutomaticEntry(entry)){launchLatest(browser);return;}
    function isAutomaticEntry(script){
        if(!script?.src)return false;
        try{
            const url=new URL(script.src);
            if(url.origin!=='https://cdn.jsdelivr.net'||url.username||url.password)return false;
            const path=decodeURIComponent(url.pathname);
            return path==='/gh/blagagrobert-cell/SimpleGeb-s-TW-scripts@codex/combined-records/scripts/combined-records.js'||url.searchParams.get('sg_latest')==='1'&&/^\/gh\/blagagrobert-cell\/SimpleGeb-s-TW-scripts@[a-f0-9]{40}\/scripts\/combined-records\.js$/.test(path);
        }catch{return false;}
    }
    function launchLatest(window){
        const document=window.document,existing=document.getElementById('sg-combined-records');
        if(existing){existing.scrollIntoView?.();return;}
        if(window[LATEST_LAUNCH_KEY])return;
        const controller=new window.AbortController(),state={cancelled:false};
        window[LATEST_LAUNCH_KEY]=state;
        const counterKey=LATEST_LAUNCH_KEY+'Counter',previous=window[counterKey];
        const counter=window[counterKey]=Number.isSafeInteger(previous)&&previous<Number.MAX_SAFE_INTEGER?previous+1:1;
        let script,timer;
        const active=()=>!state.cancelled&&window[LATEST_LAUNCH_KEY]===state;
        const timeout=new Promise((resolve,reject)=>{
            timer=window.setTimeout(()=>{
                state.cancelled=true;controller.abort();reject(new Error('The latest-release lookup or script load timed out.'));
            },20000);
        });
        const load=async()=>{
            const url='https://api.github.com/repos/blagagrobert-cell/SimpleGeb-s-TW-scripts/git/ref/heads/release/combined-records?sg_latest='+Date.now()+'-'+counter;
            const response=await window.fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:controller.signal});
            if(!active())return;
            if(!response.ok)throw new Error('GitHub release lookup failed (HTTP '+response.status+'). Public API limits or network restrictions may apply.');
            const release=await response.json();
            if(!active())return;
            if(release?.ref!=='refs/heads/release/combined-records'||release.object?.type!=='commit'||typeof release.object.sha!=='string'||!/^[a-f0-9]{40}$/.test(release.object.sha))throw new Error('GitHub returned invalid release metadata.');
            await new Promise((resolve,reject)=>{
                script=document.createElement('script');
                script[LATEST_LAUNCH_KEY]=state;
                script.src='https://cdn.jsdelivr.net/gh/blagagrobert-cell/SimpleGeb-s-TW-scripts@'+release.object.sha+'/scripts/combined-records.js';
                script.crossOrigin='anonymous';script.referrerPolicy='no-referrer';
                script.onload=resolve;
                script.onerror=()=>reject(new Error('The validated release script could not load. Check network or content-security restrictions.'));
                document.head.appendChild(script);
            });
        };
        Promise.race([load(),timeout]).catch(error=>{
            state.cancelled=true;controller.abort();
            window.alert('Could not load the latest version of Tribal Chronicle. '+(error?.message||'Unknown loading error.'));
        }).finally(()=>{
            window.clearTimeout(timer);
            if(script){script.onload=script.onerror=null;script.remove();}
            if(window[LATEST_LAUNCH_KEY]===state)delete window[LATEST_LAUNCH_KEY];
        });
    }
